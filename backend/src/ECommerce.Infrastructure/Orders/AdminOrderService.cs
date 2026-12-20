using System.Globalization;
using ECommerce.Application.Abstractions;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Orders;
using Invoice = ECommerce.Application.Features.Orders.Invoice;
using ECommerce.Domain.Common;
using ECommerce.Domain.Orders;
using ECommerce.Domain.Payments;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Orders;

/// <summary>An administrator's orders: list, detail, status (T6), cancel (T4) and refund record (T8).</summary>
internal sealed class AdminOrderService(
    AppDbContext db, OrderOperations operations, OrderReader reader, ICurrentUser caller) : IAdminOrderService
{
    public async Task<AdminOrderPage> ListAsync(AdminOrderQuery query, CancellationToken cancellationToken)
    {
        var found = db.Orders.AsNoTracking().AsQueryable();
        if (query.Q?.Trim() is { Length: > 0 } text)
        {
            found = found.Where(o => o.OrderNumber.Contains(text) || o.CustomerName.Contains(text) || o.CustomerEmail.Contains(text));
        }

        if (query.Status is { } status)
        {
            found = found.Where(o => o.Status == status);
        }

        if (query.PaymentStatus is { } payment)
        {
            found = found.Where(o => o.PaymentStatus == payment);
        }

        if (query.CustomerId is { } customer)
        {
            found = found.Where(o => o.CustomerId == customer);
        }

        if (query.NeedsRefund is { } needs)
        {
            found = found.Where(o => db.PaymentAttempts.Any(a => a.OrderId == o.Id && a.NeedsRefund
                && !db.Refunds.Any(r => r.PaymentAttemptId == a.Id)) == needs);
        }

        var total = await found.CountAsync(cancellationToken);
        // The page is chosen on the narrow key first (a sort of ids), then its rows are read. Sorting the finished rows made
        // the server ask for a memory grant of up to 387 MB per request (performance audit round 3), and a few of them
        // at once stalled every other query waiting for memory.
        var ids = await found.OrderByDescending(o => o.PlacedAtUtc).ThenByDescending(o => o.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize).Select(o => o.Id).ToListAsync(cancellationToken);
        var rows = await db.Orders.AsNoTracking().Where(o => ids.Contains(o.Id))
            .Select(o => new { o.Id, Summary = new AdminOrderSummary(
                o.OrderNumber, o.CustomerName, o.CustomerEmail, o.Status, o.PaymentStatus, o.PaymentMethod, o.PlacedAtUtc,
                o.GrandTotal,
                db.PaymentAttempts.Any(a => a.OrderId == o.Id && a.NeedsRefund && !db.Refunds.Any(r => r.PaymentAttemptId == a.Id))) })
            .ToListAsync(cancellationToken);
        var items = ids.Join(rows, id => id, r => r.Id, (_, r) => r.Summary).ToList();
        return new AdminOrderPage(items, query.Page, query.PageSize, total, (total + query.PageSize - 1) / query.PageSize);
    }

    public async Task<Result<AdminOrder>> GetAsync(string orderNumber, string language, CancellationToken cancellationToken) =>
        await db.Orders.AnyAsync(o => o.OrderNumber == orderNumber, cancellationToken)
            ? await reader.DescribeForAdminAsync(orderNumber, language, cancellationToken)
            : AppError.NotFound;

    public async Task<Result<AdminOrder>> SetStatusAsync(
        string orderNumber, OrderStatusRequest request, string language, CancellationToken cancellationToken)
    {
        var target = request.Status!.Value;
        var reason = request.Reason?.Trim();
        var done = await db.InTransactionAsync<Done>(async () =>
        {
            var order = await operations.LockAsync(orderNumber, cancellationToken);
            if (order is null)
            {
                return AppError.NotFound;
            }

            // A repeat from a stale screen must not apply twice: the version is judged first.
            if (!VersionMatches(order, request.RowVersion))
            {
                return AppError.ConcurrencyConflict;
            }

            if (!OrderTransitions.Next(order.Status).Contains(target))
            {
                return AppError.InvalidTransition;
            }

            if (target == OrderStatus.DeliveryFailed && string.IsNullOrEmpty(reason))
            {
                return CatalogSupport.Invalid([new FieldProblem("reason", "required")]);
            }

            var before = order.Status;
            var actor = new Actor(ActorType.Admin, caller.UserId);
            var now = operations.Now;
            if (target == OrderStatus.DeliveryFailed)
            {
                await operations.FailDeliveryAsync(order, actor, reason!, cancellationToken);
            }
            else
            {
                order.Status = target;
                if (target == OrderStatus.Delivered && order.PaymentStatus == PaymentStatus.Pending)
                {
                    // Cash is collected at the door: this is when the order is paid (DEC-049).
                    order.PaymentStatus = PaymentStatus.Paid;
                    order.PaidAtUtc = now;
                }

                operations.AddHistory(order, before, actor, reason is { Length: > 0 } ? reason : null, now);
                await operations.QueueEmailAsync(order, before, now, cancellationToken);
            }

            operations.Audit(actor, "order.status_changed", order, new { from = before.ToString(), to = target.ToString(), reason });
            await db.SaveChangesAsync(cancellationToken);
            return default(Done);
        }, cancellationToken);
        return done.Failure is { } failure ? failure : await reader.DescribeForAdminAsync(orderNumber, language, cancellationToken);
    }

    public async Task<Result<AdminOrder>> CancelAsync(
        string orderNumber, AdminCancelRequest request, string language, CancellationToken cancellationToken)
    {
        var reason = request.Reason?.Trim();
        var done = await db.InTransactionAsync<Done>(async () =>
        {
            var order = await operations.LockAsync(orderNumber, cancellationToken);
            if (order is null)
            {
                return AppError.NotFound;
            }

            if (order.Status == OrderStatus.Cancelled)
            {
                return default(Done);
            }

            if (!VersionMatches(order, request.RowVersion))
            {
                return AppError.ConcurrencyConflict;
            }

            if (!OrderLifecycle.CanCancel(order.Status))
            {
                return AppError.InvalidTransition;
            }

            var actor = new Actor(ActorType.Admin, caller.UserId);
            var before = order.Status;
            await operations.CancelAsync(order, actor, reason is { Length: > 0 } ? reason : null, cancellationToken);
            operations.Audit(actor, "order.cancelled", order, new { from = before.ToString(), reason });
            await db.SaveChangesAsync(cancellationToken);
            return default(Done);
        }, cancellationToken);
        return done.Failure is { } failure ? failure : await reader.DescribeForAdminAsync(orderNumber, language, cancellationToken);
    }

    public async Task<Result<AdminOrder>> RecordRefundAsync(
        string orderNumber, RefundRequest request, string language, CancellationToken cancellationToken)
    {
        var attemptId = request.PaymentAttemptId!.Value;
        var note = request.Note!.Trim();
        if (note.Length == 0)
        {
            return CatalogSupport.Invalid([new FieldProblem("note", "required")]);
        }

        var done = await db.InTransactionAsync<Done>(async () =>
        {
            var order = await operations.LockAsync(orderNumber, cancellationToken);
            if (order is null)
            {
                return AppError.NotFound;
            }

            var attempt = await db.PaymentAttempts.SingleOrDefaultAsync(
                a => a.Id == attemptId && a.OrderId == order.Id, cancellationToken);
            if (attempt is null)
            {
                return AppError.NotFound;
            }

            // A charge is refunded once; a repeat changes nothing.
            if (await db.Refunds.AnyAsync(r => r.PaymentAttemptId == attemptId, cancellationToken))
            {
                return default(Done);
            }

            if (!attempt.NeedsRefund)
            {
                return AppError.RefundNotApplicable;
            }

            var actor = new Actor(ActorType.Admin, caller.UserId);
            var now = operations.Now;
            db.Refunds.Add(new Refund
            {
                OrderId = order.Id, PaymentAttemptId = attempt.Id, Amount = attempt.Amount, Note = note,
                RecordedByUserId = caller.UserId, RecordedAtUtc = now,
            });
            await db.SaveChangesAsync(cancellationToken);

            var owed = await db.PaymentAttempts.AnyAsync(
                a => a.OrderId == order.Id && a.NeedsRefund && !db.Refunds.Any(r => r.PaymentAttemptId == a.Id), cancellationToken);
            if (order.PaymentStatus == PaymentStatus.RefundRequired && !owed)
            {
                order.PaymentStatus = PaymentStatus.Refunded;
                operations.AddHistory(order, order.Status, actor, note, now);
            }

            operations.Audit(actor, "order.refund_recorded", order,
                new { paymentAttemptId = attempt.Id, amount = attempt.Amount.ToString("0.00", CultureInfo.InvariantCulture) });
            await db.SaveChangesAsync(cancellationToken);
            return default(Done);
        }, cancellationToken);
        return done.Failure is { } failure ? failure : await reader.DescribeForAdminAsync(orderNumber, language, cancellationToken);
    }

    public async Task<Result<Invoice>> GetInvoiceAsync(string orderNumber, string language, CancellationToken cancellationToken) =>
        await reader.InvoiceAsync(orderNumber, language, null, cancellationToken) is { } invoice ? invoice : AppError.NotFound;

    private static bool VersionMatches(Order order, string? version)
    {
        var bytes = new byte[8];
        return Convert.TryFromBase64String(version ?? "", bytes, out var written) && written == bytes.Length
            && order.RowVersion.AsSpan().SequenceEqual(bytes);
    }
}
