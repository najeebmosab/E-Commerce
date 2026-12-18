using System.Globalization;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Payments;
using ECommerce.Domain.Common;
using ECommerce.Domain.Orders;
using ECommerce.Domain.Payments;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Orders;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Payments;

/// <summary>
/// T3: what a verified payment notification does. Signature and time have been checked before it gets here. Whatever the
/// notification says, it is recorded and acknowledged; what it may change is decided by the order's own state, so that a
/// late, repeated or surplus charge is flagged for refund and never disturbs a valid order (DEC-019, BR-PAY-04 to 06).
/// </summary>
internal sealed class PaymentNotificationService(AppDbContext db, OrderOperations operations) : IPaymentNotifications
{
    private const string UniqueEvent = "UQ_PaymentNotifications_EventId";

    public async Task ApplyAsync(PaymentNotificationRequest notification, byte[] payloadHash, CancellationToken cancellationToken)
    {
        try
        {
            await db.InTransactionAsync<Done>(
                async () =>
                {
                    await ApplyInTransactionAsync(notification, payloadHash, cancellationToken);
                    return default(Done);
                },
                cancellationToken);
        }
        catch (DbUpdateException exception) when (CatalogSupport.Violates(exception, UniqueEvent))
        {
            // The same event was being applied twice at once; the other copy won and this one is a repeat.
            db.ChangeTracker.Clear();
        }
    }

    private async Task ApplyInTransactionAsync(PaymentNotificationRequest n, byte[] hash, CancellationToken cancellationToken)
    {
        var eventId = n.EventId!.Value;
        var now = operations.Now;
        var session = await db.PaymentAttempts.AsNoTracking()
            .Where(a => a.SessionReference == n.SessionReference && a.ClientRequestKey != null)
            .Select(a => new { a.Id, a.OrderId }).SingleOrDefaultAsync(cancellationToken);
        if (session is null)
        {
            if (!await db.PaymentNotifications.AnyAsync(p => p.EventId == eventId, cancellationToken))
            {
                Record(n, hash, null, NotificationResult.UnknownSession, now);
                await db.SaveChangesAsync(cancellationToken);
            }

            return;
        }

        var order = await operations.LockAsync(session.OrderId, cancellationToken);
        if (await db.PaymentNotifications.AnyAsync(p => p.EventId == eventId, cancellationToken))
        {
            return;
        }

        var attempt = await db.PaymentAttempts.SingleAsync(a => a.Id == session.Id, cancellationToken);
        var transaction = n.TransactionId!;
        var result = NotificationResult.NoChange;
        PaymentAttempt? subject = attempt;
        var actor = Actor.System;

        if (n.Amount != attempt.Amount || n.Currency != attempt.Currency)
        {
            // Never confirms an order. The mismatch is kept for the administrator to see.
            result = NotificationResult.AmountMismatch;
            operations.Audit(actor, "payment.amount_mismatch", order, new { paymentAttemptId = attempt.Id });
        }
        else if (n.Outcome == PaymentOutcome.Failed)
        {
            // A failure changes only its own attempt, and never a paid order.
            if (attempt.Status == PaymentAttemptStatus.Initiated)
            {
                attempt.Status = PaymentAttemptStatus.Failed;
                attempt.CompletedAtUtc = now;
                result = NotificationResult.FailureRecorded;
            }
        }
        else if (await db.PaymentAttempts.AnyAsync(
            a => a.ProviderTransactionId == transaction && a.Status == PaymentAttemptStatus.Succeeded, cancellationToken))
        {
            // Each provider transaction is processed once.
            result = NotificationResult.NoChange;
        }
        else
        {
            if (attempt.Status == PaymentAttemptStatus.Succeeded)
            {
                // A second, different charge for the same session: its own row.
                subject = new PaymentAttempt
                {
                    OrderId = order.Id,
                    SessionReference = attempt.SessionReference,
                    Amount = n.Amount!.Value,
                    Currency = n.Currency!,
                    Status = PaymentAttemptStatus.Succeeded,
                    ProviderTransactionId = transaction,
                    CreatedAtUtc = now,
                    CompletedAtUtc = now,
                };
                db.PaymentAttempts.Add(subject);
            }
            else
            {
                attempt.Status = PaymentAttemptStatus.Succeeded;
                attempt.ProviderTransactionId = transaction;
                attempt.CompletedAtUtc = now;
            }

            // A payment that arrives after the window but before the sweep finds the order has already run out.
            if (order.Status == OrderStatus.PendingPayment && order.PaymentExpiresAtUtc is { } deadline && deadline <= now)
            {
                await operations.CancelAsync(order, actor, OrderExpirer.Reason, cancellationToken);
                operations.Audit(actor, "order.expired", order);
            }

            if (order.Status == OrderStatus.PendingPayment)
            {
                var before = order.Status;
                subject.IsApplied = true;
                order.Status = OrderStatus.Confirmed;
                order.PaymentStatus = PaymentStatus.Paid;
                order.PaidAtUtc = now;
                order.PaymentExpiresAtUtc = null;
                operations.AddHistory(order, before, actor, "Payment received", now);
                await operations.QueueEmailAsync(order, before, now, cancellationToken);
                await operations.IssueInvoiceAsync(order, now, cancellationToken);
                operations.Audit(actor, "payment.applied", order, new { paymentAttemptId = subject.Id });
                result = NotificationResult.Applied;
            }
            else
            {
                // Paid, cancelled or otherwise settled: this money is not the order's. It is flagged and the order is not reopened.
                subject.NeedsRefund = true;
                if (order.PaymentStatus is PaymentStatus.Voided or PaymentStatus.Refunded)
                {
                    order.PaymentStatus = PaymentStatus.RefundRequired;
                }

                operations.AddHistory(order, order.Status, actor, "Extra payment flagged for refund", now);
                operations.Audit(actor, "payment.refund_flagged", order, new { paymentAttemptId = attempt.Id, transaction });
                result = NotificationResult.RefundFlagged;
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        Record(n, hash, subject?.Id ?? attempt.Id, result, now);
        await db.SaveChangesAsync(cancellationToken);
    }

    private void Record(PaymentNotificationRequest n, byte[] hash, int? attemptId, NotificationResult result, DateTime now) =>
        db.PaymentNotifications.Add(new PaymentNotification
        {
            EventId = n.EventId!.Value,
            SessionReference = n.SessionReference!,
            ProviderTransactionId = n.TransactionId!,
            Outcome = n.Outcome!.Value,
            Amount = n.Amount!.Value,
            Currency = n.Currency!,
            PayloadHash = hash,
            PaymentAttemptId = attemptId,
            Result = result,
            ReceivedAtUtc = now,
        });
}
