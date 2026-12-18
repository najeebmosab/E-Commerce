using ECommerce.Application.Common;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ECommerce.Infrastructure.Orders;

/// <summary>T5 for one order: lock, look again, then end it exactly as a cancellation would. Safe to run from several instances.</summary>
internal sealed class OrderExpirer(AppDbContext db, OrderOperations operations)
{
    public const string Reason = "Payment window expired";

    /// <returns>True when this call ended the order; false when a payment or a cancellation got there first.</returns>
    public async Task<bool> ExpireAsync(int orderId, CancellationToken cancellationToken)
    {
        var result = await db.InTransactionAsync<bool>(async () =>
        {
            var order = await operations.LockAsync(orderId, cancellationToken);
            if (order.Status != OrderStatus.PendingPayment || order.PaymentExpiresAtUtc is not { } deadline
                || deadline > operations.Now)
            {
                return false;
            }

            await operations.CancelAsync(order, Actor.System, Reason, cancellationToken);
            operations.Audit(Actor.System, "order.expired", order);
            await db.SaveChangesAsync(cancellationToken);
            return true;
        }, cancellationToken);
        return result.Value;
    }
}

/// <summary>
/// Every minute, ends the unpaid electronic orders whose payment window has passed (BR-PAY-04, T5): up to 50 at a
/// time, each in its own transaction, so one that fails does not hold up the others.
/// </summary>
public sealed partial class OrderExpiryService(
    IServiceScopeFactory scopes, TimeProvider clock, IConfiguration configuration, ILogger<OrderExpiryService> logger)
    : BackgroundService
{
    public const string IntervalKey = "Orders:ExpirySweepSeconds";
    private const int BatchSize = 50;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(configuration.GetValue(IntervalKey, 60)));
        do
        {
            try
            {
                await SweepAsync(stoppingToken);
            }
            catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
            {
                LogFailed(exception);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    /// <param name="onlyCustomerEmails">Limits the sweep to these customers' orders. Only tests that share one database use it; the service always sweeps everything.</param>
    /// <returns>The number of orders ended by this sweep.</returns>
    public async Task<int> SweepAsync(CancellationToken cancellationToken, IReadOnlyCollection<string>? onlyCustomerEmails = null)
    {
        List<int> due;
        await using (var scope = scopes.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var now = clock.GetUtcNow().UtcDateTime;
            var orders = db.Orders.AsNoTracking();
            if (onlyCustomerEmails is not null)
            {
                orders = orders.Where(o => db.Users.Any(u => u.Id == o.CustomerId && onlyCustomerEmails.Contains(u.Email!)));
            }

            due = await orders
                .Where(o => o.Status == OrderStatus.PendingPayment && o.PaymentExpiresAtUtc <= now)
                .OrderBy(o => o.PaymentExpiresAtUtc).Take(BatchSize).Select(o => o.Id)
                .ToListAsync(cancellationToken);
        }

        var ended = 0;
        foreach (var id in due)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                if (await scope.ServiceProvider.GetRequiredService<OrderExpirer>().ExpireAsync(id, cancellationToken))
                {
                    ended++;
                }
            }
            catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
            {
                LogOrderFailed(exception, id);
            }
        }

        return ended;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Unpaid orders could not be checked for expiry")]
    private partial void LogFailed(Exception exception);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Order {OrderId} could not be ended after its payment window")]
    private partial void LogOrderFailed(Exception exception, int orderId);
}
