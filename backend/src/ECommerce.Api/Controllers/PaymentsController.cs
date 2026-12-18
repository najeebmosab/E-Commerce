using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using ECommerce.Api.Authentication;
using ECommerce.Api.Errors;
using ECommerce.Api.Middleware;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Payments;
using ECommerce.Infrastructure.Payments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

namespace ECommerce.Api.Controllers;

/// <summary>The sandbox gateway's screen, and the only door by which a payment result enters the system.</summary>
[ApiController]
[Route("api/v1")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed partial class PaymentsController(
    IPaymentNotifications notifications, IPaymentSimulator simulator, IOptions<PaymentOptions> options, TimeProvider clock,
    ILogger<PaymentsController> logger) : ControllerBase
{
    private const int MaxBodyBytes = 8 * 1024;

    private static readonly JsonSerializerOptions Strict = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(allowIntegerValues: false) },
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    };

    /// <summary>
    /// Gateway callback (T3). Authenticated by its signature over the raw bytes, with a constant-time comparison; refused if
    /// older or newer than five minutes. The body is never logged.
    /// </summary>
    [HttpPost("payments/notifications", Name = "receivePaymentNotification")]
    [AllowAnonymous]
    [EndpointRateLimit(RateLimitPolicies.PaymentWebhook)]
    [ProducesResponseType<NotificationAck>(StatusCodes.Status200OK)]
    public async Task<ActionResult<NotificationAck>> Receive(CancellationToken cancellationToken)
    {
        using var buffer = new MemoryStream();
        var chunk = new byte[1024];
        int read;
        while ((read = await Request.Body.ReadAsync(chunk, cancellationToken)) > 0)
        {
            if (buffer.Length + read > MaxBodyBytes)
            {
                return Reject("too large");
            }

            buffer.Write(chunk, 0, read);
        }

        var body = buffer.ToArray();
        if (!long.TryParse(Request.Headers[PaymentSignature.TimestampHeader], NumberStyles.None, CultureInfo.InvariantCulture, out var timestamp))
        {
            return Reject("no timestamp");
        }

        if (Math.Abs((clock.GetUtcNow().ToUnixTimeSeconds() - timestamp)) > PaymentSignature.Window.TotalSeconds)
        {
            return Reject("outside the replay window");
        }

        if (!PaymentSignature.IsValid(options.Value.GatewaySecret, timestamp, body, Request.Headers[PaymentSignature.SignatureHeader]))
        {
            return Reject("bad signature");
        }

        PaymentNotificationRequest? notification;
        try
        {
            notification = JsonSerializer.Deserialize<PaymentNotificationRequest>(body, Strict);
        }
        catch (JsonException)
        {
            notification = null;
        }

        var problems = new List<ValidationResult>();
        if (notification is null || !Validator.TryValidateObject(notification, new ValidationContext(notification), problems, validateAllProperties: true))
        {
            return ApiErrors.Result(HttpContext, new Failure(AppError.ValidationFailed, [.. problems
                .SelectMany(p => p.MemberNames.DefaultIfEmpty("body").Select(member => new FieldProblem(
                    char.ToLowerInvariant(member[0]) + member[1..],
                    ErrorCodes.Fields.Contains(p.ErrorMessage ?? "") ? p.ErrorMessage! : "invalid_format")))
                .DefaultIfEmpty(new FieldProblem("body", "invalid_format"))]));
        }

        await notifications.ApplyAsync(notification, SHA256.HashData(body), cancellationToken);
        return new NotificationAck(true);
    }

    /// <summary>Sandbox screen: choose how the simulated gateway behaves. It then signs and sends its own notification.</summary>
    [HttpPost("sim-gateway/sessions/{sessionReference}/complete", Name = "simulatePayment")]
    [Authorize(Policy = Policies.Customer)]
    [EndpointRateLimit(RateLimitPolicies.PaymentSimulate)]
    [ProducesResponseType<SimulateAccepted>(StatusCodes.Status202Accepted)]
    public async Task<ActionResult<SimulateAccepted>> Simulate(
        string sessionReference, SimulateRequest request, CancellationToken cancellationToken)
    {
        var result = await simulator.SimulateAsync(sessionReference, request.Scenario!, cancellationToken);
        return result.Failure is { } failure
            ? ApiErrors.Result(HttpContext, failure)
            : new ObjectResult(result.Value) { StatusCode = StatusCodes.Status202Accepted };
    }

    private ObjectResult Reject(string reason)
    {
        LogRejected(reason);
        return ApiErrors.Result(HttpContext, StatusCodes.Status401Unauthorized, ErrorCodes.InvalidSignature);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "A payment notification was rejected: {Reason}")]
    private partial void LogRejected(string reason);
}
