using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using ECommerce.Application.Features.Payments;
using ECommerce.Domain.Payments;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ECommerce.Infrastructure.Payments;

/// <summary>How a signed notification reaches the application. The real one is an HTTP POST to the public address.</summary>
public interface INotificationSender
{
    Task SendAsync(string json, long timestamp, string signature, CancellationToken cancellationToken);
}

internal sealed class HttpNotificationSender(HttpClient client, IOptions<PaymentOptions> options) : INotificationSender
{
    public async Task SendAsync(string json, long timestamp, string signature, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, new Uri(new Uri(options.Value.PublicBaseUrl), "/api/v1/payments/notifications"))
        {
            Content = new StringContent(json, new UTF8Encoding(false), new MediaTypeHeaderValue("application/json")),
        };
        request.Headers.Add(PaymentSignature.TimestampHeader, timestamp.ToString(System.Globalization.CultureInfo.InvariantCulture));
        request.Headers.Add(PaymentSignature.SignatureHeader, signature);
        using var response = await client.SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();
    }
}

/// <summary>
/// The simulated payment gateway (ADR-007): no card is ever entered. It plays one of a few scenarios and then does what
/// a real provider does: signs a notification with the shared secret and posts it to the public webhook, so that the
/// real verification path is always the one exercised. A pause or a timeout lives only in memory; losing it on a
/// restart is indistinguishable from a gateway that never answered, and the order's own payment window ends it.
/// </summary>
public sealed class SimulatedGateway(
    INotificationSender sender, IOptions<PaymentOptions> options, TimeProvider clock, ILogger<SimulatedGateway> logger)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    private readonly ConcurrentDictionary<Guid, Task> _running = new();

    private sealed record Charge(Guid EventId, string TransactionId, PaymentOutcome Outcome);

    /// <summary>Starts the scenario and returns at once, as a gateway that answers "accepted" does.</summary>
    internal SimulateAccepted Play(string sessionReference, decimal amount, string currency, string scenario)
    {
        var delay = options.Value.SimulatedDelaySeconds;
        var first = new Charge(Guid.NewGuid(), NewTransactionId(), PaymentOutcome.Succeeded);
        (Charge[] Charges, TimeSpan Wait) plan = scenario switch
        {
            SimulatorScenarios.Success => ([first], TimeSpan.Zero),
            SimulatorScenarios.Failure => ([first with { Outcome = PaymentOutcome.Failed }], TimeSpan.Zero),
            SimulatorScenarios.DelayedSuccess => ([first], TimeSpan.FromSeconds(delay)),
            // The same notification twice: the provider retried.
            SimulatorScenarios.DuplicateNotification => ([first, first], TimeSpan.Zero),
            // Two different charges for one session: the customer paid twice.
            SimulatorScenarios.DuplicateCharge => ([first, new Charge(Guid.NewGuid(), NewTransactionId(), PaymentOutcome.Succeeded)], TimeSpan.Zero),
            // Silence: nothing is ever sent.
            _ => ([], TimeSpan.Zero),
        };

        if (plan.Charges.Length > 0)
        {
            var id = Guid.NewGuid();
            _running[id] = Task.Run(async () =>
            {
                try
                {
                    if (plan.Wait > TimeSpan.Zero)
                    {
                        await Task.Delay(plan.Wait, clock);
                    }

                    foreach (var charge in plan.Charges)
                    {
                        await SendAsync(sessionReference, amount, currency, charge);
                    }
                }
                catch (Exception exception)
                {
                    // A gateway that cannot reach us has failed; there is nobody to tell.
                    logger.LogWarning(exception, "The simulated gateway could not deliver a notification");
                }
                finally
                {
                    _running.TryRemove(id, out _);
                }
            });
        }

        return new SimulateAccepted(scenario, scenario == SimulatorScenarios.DelayedSuccess ? delay : null);
    }

    /// <summary>Completes when every scenario started so far has delivered what it was going to. For tests.</summary>
    public Task WhenIdleAsync() => Task.WhenAll(_running.Values);

    private async Task SendAsync(string sessionReference, decimal amount, string currency, Charge charge)
    {
        var body = JsonSerializer.Serialize(new
        {
            eventId = charge.EventId,
            sessionReference,
            transactionId = charge.TransactionId,
            outcome = charge.Outcome,
            amount,
            currency,
            occurredAt = clock.GetUtcNow().UtcDateTime,
        }, Json);
        // Signed when it is sent, so that a delay and the replay window do not collide.
        var timestamp = clock.GetUtcNow().ToUnixTimeSeconds();
        var signature = PaymentSignature.Sign(options.Value.GatewaySecret, timestamp, Encoding.UTF8.GetBytes(body));
        await sender.SendAsync(body, timestamp, signature, CancellationToken.None);
    }

    private static string NewTransactionId() => "txn_" + Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(10));
}
