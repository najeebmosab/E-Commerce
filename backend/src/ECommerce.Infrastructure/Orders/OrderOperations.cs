using System.Globalization;
using ECommerce.Domain.Common;
using ECommerce.Domain.Inventory;
using ECommerce.Domain.Notifications;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Inventory;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;

namespace ECommerce.Infrastructure.Orders;

/// <summary>Who is acting on an order: a customer, an administrator, or the application itself.</summary>
internal readonly record struct Actor(ActorType Type, Guid? UserId)
{
    public static readonly Actor System = new(ActorType.System, null);
}

/// <summary>
/// What every order change shares: taking the order's lock, giving stock and the coupon back, issuing and
/// cancelling the invoice and writing the history. Used by the customer, the administrator, the expiry sweep and
/// the payment notification, so that each of them ends an order in exactly the same way (T4, T5).
/// Callers hold a transaction and the order's lock.
/// </summary>
internal sealed class OrderOperations(
    AppDbContext db, IStockWriter stock, AuditTrail audit, TimeProvider time, IHostEnvironment environment)
{
    public DateTime Now => time.GetUtcNow().UtcDateTime;

    /// <summary>
    /// Takes the order's row lock and loads it with its lines. The lock is always taken on the primary key, however the
    /// order was found: a lock taken through another index would not keep out a writer that locked by id.
    /// </summary>
    public async Task<Order?> LockAsync(string orderNumber, CancellationToken cancellationToken)
    {
        var id = await db.Orders.AsNoTracking().Where(o => o.OrderNumber == orderNumber).Select(o => o.Id)
            .SingleOrDefaultAsync(cancellationToken);
        return id == 0 ? null : await LockAsync(id, cancellationToken);
    }

    public async Task<Order> LockAsync(int orderId, CancellationToken cancellationToken)
    {
        _ = await db.Database
            .SqlQuery<int>($"SELECT Id AS [Value] FROM Orders WITH (UPDLOCK, ROWLOCK) WHERE Id = {orderId}")
            .ToListAsync(cancellationToken);
        return await db.Orders.Include(o => o.Items).SingleAsync(o => o.Id == orderId, cancellationToken);
    }

    /// <summary>
    /// T4 steps 4 to 7. Gives the stock back once (a unique index refuses a second restoration), releases the coupon use
    /// once, settles the payment status, cancels the invoice and records the change. Does not save.
    /// </summary>
    public async Task CancelAsync(Order order, Actor actor, string? reason, CancellationToken cancellationToken)
    {
        var now = Now;
        var before = order.Status;
        foreach (var item in order.Items.OrderBy(i => i.VariantId))
        {
            var after = await stock.ChangeAsync(item.VariantId, item.Quantity, now, cancellationToken)
                ?? throw new InvalidOperationException("Giving stock back cannot fail.");
            db.StockMovements.Add(new StockMovement
            {
                VariantId = item.VariantId,
                Type = StockMovementType.OrderCancelled,
                QuantityChange = item.Quantity,
                QuantityAfter = after,
                OrderId = order.Id,
                ActorUserId = actor.UserId,
                CreatedAtUtc = now,
            });
        }

        await ReleaseCouponAsync(order.Id, now, cancellationToken);

        if (order.PaymentStatus == PaymentStatus.Paid && order.GrandTotal > 0)
        {
            order.PaymentStatus = PaymentStatus.RefundRequired;
            await FlagAppliedChargeAsync(order.Id, cancellationToken);
        }
        else
        {
            // Nothing was paid, or nothing was owed.
            order.PaymentStatus = PaymentStatus.Voided;
        }

        order.Status = OrderStatus.Cancelled;
        order.StockRestoredAtUtc = now;
        order.PaymentExpiresAtUtc = null;
        await db.Invoices.Where(i => i.OrderId == order.Id && i.CancelledAtUtc == null)
            .ExecuteUpdateAsync(set => set.SetProperty(i => i.CancelledAtUtc, now), cancellationToken);
        AddHistory(order, before, actor, reason, now);
        await QueueEmailAsync(order, before, now, cancellationToken);
    }

    /// <summary>
    /// Queues the e-mail for what just happened to the order, in the same transaction as the change: once per kind of
    /// event (a unique index), and only where the store has the message switched on. Production has no delivery, so
    /// nothing is queued there.
    /// </summary>
    public async Task QueueEmailAsync(Order order, OrderStatus? from, DateTime now, CancellationToken cancellationToken)
    {
        var type = order.Status switch
        {
            OrderStatus.Confirmed => EmailType.OrderConfirmed,
            OrderStatus.Shipped => EmailType.OrderShipped,
            OrderStatus.Delivered => EmailType.OrderDelivered,
            OrderStatus.Cancelled => EmailType.OrderCancelled,
            _ => (EmailType?)null,
        };
        if (type is null || from == order.Status || environment.IsProduction())
        {
            return;
        }

        var settings = await db.StoreSettings.AsNoTracking().Select(s => new
        {
            s.NotifyOrderConfirmed, s.NotifyOrderShipped, s.NotifyOrderDelivered, s.NotifyOrderCancelled,
        }).SingleAsync(cancellationToken);
        var wanted = type.Value switch
        {
            EmailType.OrderConfirmed => settings.NotifyOrderConfirmed,
            EmailType.OrderShipped => settings.NotifyOrderShipped,
            EmailType.OrderDelivered => settings.NotifyOrderDelivered,
            _ => settings.NotifyOrderCancelled,
        };
        if (!wanted)
        {
            return;
        }

        db.EmailOutbox.Add(new EmailOutboxMessage
        {
            Type = type.Value,
            OrderId = order.Id,
            RecipientEmail = order.CustomerEmail,
            LanguageCode = order.LanguageCode,
            NextAttemptAtUtc = now,
            CreatedAtUtc = now,
        });
    }

    /// <summary>A shipment that did not arrive (T6): the money side is settled, the stock and the coupon are left as they are (DEC-039).</summary>
    public async Task FailDeliveryAsync(Order order, Actor actor, string reason, CancellationToken cancellationToken)
    {
        var before = order.Status;
        if (order.PaymentStatus == PaymentStatus.Paid && order.GrandTotal > 0)
        {
            order.PaymentStatus = PaymentStatus.RefundRequired;
            await FlagAppliedChargeAsync(order.Id, cancellationToken);
        }
        else
        {
            order.PaymentStatus = PaymentStatus.Voided;
        }

        order.Status = OrderStatus.DeliveryFailed;
        AddHistory(order, before, actor, reason, Now);
    }

    public void AddHistory(Order order, OrderStatus? from, Actor actor, string? reason, DateTime now) =>
        db.OrderStatusHistory.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            FromStatus = from,
            ToStatus = order.Status,
            PaymentStatusAfter = order.PaymentStatus,
            ActorType = actor.Type,
            ActorUserId = actor.UserId,
            Reason = reason,
            CreatedAtUtc = now,
        });

    /// <summary>A confirmed order gets its invoice once, from its own figures (BR-PRC-07).</summary>
    public async Task IssueInvoiceAsync(Order order, DateTime now, CancellationToken cancellationToken)
    {
        var number = (await db.Database.SqlQuery<int>($"SELECT NEXT VALUE FOR InvoiceNumberSequence AS [Value]")
            .ToListAsync(cancellationToken))[0];
        db.Invoices.Add(new Invoice
        {
            OrderId = order.Id,
            InvoiceNumber = $"INV-{number.ToString("D6", CultureInfo.InvariantCulture)}",
            IssuedAtUtc = now,
        });
    }

    public void Audit(Actor actor, string action, Order order, object? details = null)
    {
        if (actor.Type == ActorType.System)
        {
            audit.AddAsSystem(action, "Order", order.Id, details);
        }
        else
        {
            audit.Add(action, "Order", order.Id, details);
        }
    }

    /// <summary>The use goes back once: the redemption row is the witness, so a second release finds nothing to do.</summary>
    private async Task ReleaseCouponAsync(int orderId, DateTime now, CancellationToken cancellationToken)
    {
        var couponId = (await db.Database.SqlQuery<int>($"""
            UPDATE CouponRedemptions SET ReleasedAtUtc = {now}
            OUTPUT inserted.CouponId AS [Value]
            WHERE OrderId = {orderId} AND ReleasedAtUtc IS NULL
            """).ToListAsync(cancellationToken)).FirstOrDefault();
        if (couponId != 0)
        {
            await db.Database.ExecuteSqlAsync(
                $"UPDATE Coupons SET RedeemedCount = RedeemedCount - 1 WHERE Id = {couponId} AND RedeemedCount > 0", cancellationToken);
        }
    }

    private Task FlagAppliedChargeAsync(int orderId, CancellationToken cancellationToken) =>
        db.PaymentAttempts.Where(a => a.OrderId == orderId && a.IsApplied)
            .ExecuteUpdateAsync(set => set.SetProperty(a => a.NeedsRefund, true), cancellationToken);
}
