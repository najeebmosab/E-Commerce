using System.Security.Cryptography;
using ECommerce.Application.Abstractions;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Payments;
using ECommerce.Domain.Orders;
using ECommerce.Domain.Payments;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Orders;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace ECommerce.Infrastructure.Payments;

/// <summary>T2: a payment session for an order that is waiting for one.</summary>
internal sealed class PaymentService(AppDbContext db, OrderOperations operations, ICurrentUser caller) : IPaymentService
{
    public async Task<Result<StartedPayment>> StartAsync(string orderNumber, Guid idempotencyKey, CancellationToken cancellationToken) =>
        await db.InTransactionAsync<StartedPayment>(async () =>
        {
            var order = await operations.LockAsync(orderNumber, cancellationToken);
            if (order is null || order.CustomerId != caller.UserId)
            {
                return AppError.NotFound;
            }

            var earlier = await db.PaymentAttempts.AsNoTracking()
                .SingleOrDefaultAsync(a => a.OrderId == order.Id && a.ClientRequestKey == idempotencyKey, cancellationToken);
            if (earlier is not null)
            {
                return new StartedPayment(Session(earlier, order), Replayed: true);
            }

            if (!OrderLifecycle.CanPay(order.Status, order.PaymentStatus, order.PaymentMethod, order.PaymentExpiresAtUtc, operations.Now))
            {
                return AppError.OrderNotPayable;
            }

            var attempt = new PaymentAttempt
            {
                OrderId = order.Id,
                SessionReference = "sim_" + Convert.ToBase64String(RandomNumberGenerator.GetBytes(18)).Replace('+', '-').Replace('/', '_'),
                ClientRequestKey = idempotencyKey,
                Amount = order.GrandTotal,
                Currency = order.Currency,
                Status = PaymentAttemptStatus.Initiated,
                CreatedAtUtc = operations.Now,
            };
            db.PaymentAttempts.Add(attempt);
            await db.SaveChangesAsync(cancellationToken);
            return new StartedPayment(Session(attempt, order), Replayed: false);
        }, cancellationToken);

    private static PaymentSession Session(PaymentAttempt attempt, Order order) =>
        new(attempt.SessionReference, attempt.Amount, attempt.Currency, order.PaymentExpiresAtUtc ?? attempt.CreatedAtUtc);
}

/// <summary>The sandbox screen's choice: which way the simulated gateway behaves for one of my sessions.</summary>
internal sealed class PaymentSimulator(
    AppDbContext db, SimulatedGateway gateway, ICurrentUser caller, IOptions<PaymentOptions> options) : IPaymentSimulator
{
    public async Task<Result<SimulateAccepted>> SimulateAsync(string sessionReference, string scenario, CancellationToken cancellationToken)
    {
        if (!options.Value.SimulatorEnabled)
        {
            return AppError.NotFound;
        }

        var session = await (
            from a in db.PaymentAttempts.AsNoTracking()
            join o in db.Orders.AsNoTracking() on a.OrderId equals o.Id
            where a.SessionReference == sessionReference && a.ClientRequestKey != null && o.CustomerId == caller.UserId
            select new { a.SessionReference, a.Amount, a.Currency }).SingleOrDefaultAsync(cancellationToken);
        if (session is null)
        {
            return AppError.NotFound;
        }

        return gateway.Play(session.SessionReference, session.Amount, session.Currency, scenario);
    }
}
