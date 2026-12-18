using ECommerce.Application.Features.Catalog;
using ECommerce.Application.Features.Orders;
using Invoice = ECommerce.Application.Features.Orders.Invoice;
using ECommerce.Domain.Common;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Orders;

/// <summary>Turns a stored order into what the customer and the administrator are shown.</summary>
internal sealed class OrderReader(AppDbContext db, TimeProvider time)
{
    /// <summary>The order as the customer sees it. <paramref name="ownerId"/> null means the caller has already been authorised (administrator).</summary>
    public async Task<OrderView> DescribeAsync(string orderNumber, string language, Guid? ownerId, CancellationToken cancellationToken)
    {
        var order = await db.Orders.AsNoTracking().Include(o => o.Items.OrderBy(i => i.Id))
            .SingleAsync(o => o.OrderNumber == orderNumber && (ownerId == null || o.CustomerId == ownerId), cancellationToken);
        var timeline = await db.OrderStatusHistory.AsNoTracking().Where(h => h.OrderId == order.Id)
            .OrderBy(h => h.CreatedAtUtc).ThenBy(h => h.Id)
            .Select(h => new TimelineEntry(h.ToStatus.ToString(), h.PaymentStatusAfter.ToString(), h.CreatedAtUtc, h.Reason))
            .ToListAsync(cancellationToken);
        var attempts = (await db.PaymentAttempts.AsNoTracking().Where(a => a.OrderId == order.Id && a.ClientRequestKey != null)
            .OrderBy(a => a.Id).Select(a => new { a.Status, a.Amount, a.CreatedAtUtc, a.CompletedAtUtc })
            .ToListAsync(cancellationToken))
            .Select((a, index) => new PaymentAttemptView(index + 1, a.Status.ToString(), a.Amount, a.CreatedAtUtc, a.CompletedAtUtc))
            .ToList();
        var hasInvoice = await db.Invoices.AnyAsync(i => i.OrderId == order.Id, cancellationToken);
        return new OrderView(
            order.OrderNumber, order.Status, order.PaymentStatus, order.PaymentMethod, order.PlacedAtUtc,
            order.PaymentExpiresAtUtc,
            order.Items.Select(i => new OrderLine(
                i.VariantId, i.Sku, Pick(language, i.ProductNameEn, i.ProductNameAr, i.ProductNameHe)!,
                Pick(language, i.OptionsEn, i.OptionsAr, i.OptionsHe),
                i.ImageStorageKey is { } key ? MediaUrl.For(key) : null, i.UnitPrice, i.Quantity, i.LineTotal)).ToList(),
            order.Subtotal, order.DiscountAmount, order.CouponCode, order.DeliveryFee, order.GrandTotal, order.TaxRate,
            order.TaxAmount, TaxIncluded: true,
            new OrderAddress(
                order.ShipRecipientName, order.ShipPhone, order.ShipCity, order.ShipStreet, order.ShipBuilding,
                order.ShipPostalCode, order.ShipNotes),
            attempts, timeline,
            OrderLifecycle.CanCancel(order.Status),
            OrderLifecycle.CanPay(order.Status, order.PaymentStatus, order.PaymentMethod, order.PaymentExpiresAtUtc, time.GetUtcNow().UtcDateTime),
            hasInvoice);
    }

    public async Task<AdminOrder> DescribeForAdminAsync(string orderNumber, string language, CancellationToken cancellationToken)
    {
        var view = await DescribeAsync(orderNumber, language, null, cancellationToken);
        var head = await db.Orders.AsNoTracking().Where(o => o.OrderNumber == orderNumber)
            .Select(o => new { o.Id, o.CustomerId, o.CustomerName, o.CustomerEmail, o.Status, o.RowVersion })
            .SingleAsync(cancellationToken);
        var refunded = db.Refunds.Where(r => r.OrderId == head.Id).Select(r => r.PaymentAttemptId);
        var attempts = await db.PaymentAttempts.AsNoTracking().Where(a => a.OrderId == head.Id)
            .OrderBy(a => a.Id)
            .Select(a => new AdminPaymentAttempt(
                a.Id, a.Status.ToString(), a.Amount, a.Currency, a.ProviderTransactionId, a.IsApplied, a.NeedsRefund,
                refunded.Contains(a.Id), a.CreatedAtUtc, a.CompletedAtUtc))
            .ToListAsync(cancellationToken);
        var history = await db.OrderStatusHistory.AsNoTracking().Where(h => h.OrderId == head.Id)
            .OrderBy(h => h.CreatedAtUtc).ThenBy(h => h.Id)
            .Select(h => new AdminHistoryEntry(
                h.FromStatus == null ? null : h.FromStatus.ToString(), h.ToStatus.ToString(), h.PaymentStatusAfter.ToString(),
                h.ActorType.ToString(), db.Users.Where(u => u.Id == h.ActorUserId).Select(u => u.FullName).FirstOrDefault(),
                h.Reason, h.CreatedAtUtc))
            .ToListAsync(cancellationToken);
        return new AdminOrder(
            view, head.CustomerId, head.CustomerName, head.CustomerEmail, attempts, history,
            OrderTransitions.Allowed(head.Status), Convert.ToBase64String(head.RowVersion));
    }

    /// <summary>The invoice of an order, or null when there is none (the order was never confirmed) or it is not the owner's.</summary>
    public async Task<Invoice?> InvoiceAsync(string orderNumber, string language, Guid? ownerId, CancellationToken cancellationToken)
    {
        var found = await (
            from o in db.Orders.AsNoTracking()
            join i in db.Invoices.AsNoTracking() on o.Id equals i.OrderId
            where o.OrderNumber == orderNumber && (ownerId == null || o.CustomerId == ownerId)
            select new
            {
                i.InvoiceNumber, i.IssuedAtUtc, i.CancelledAtUtc, o.SellerName, o.SellerEmail, o.SellerPhone,
                o.SellerAddress, o.CustomerName, o.CustomerEmail,
            }).SingleOrDefaultAsync(cancellationToken);
        return found is null
            ? null
            : new Invoice(
                found.InvoiceNumber, found.IssuedAtUtc, found.CancelledAtUtc, found.SellerName, found.SellerEmail,
                found.SellerPhone, found.SellerAddress, found.CustomerName, found.CustomerEmail,
                await DescribeAsync(orderNumber, language, ownerId, cancellationToken), IsDemonstration: true);
    }

    public static string? Pick(string language, string? en, string? ar, string? he) =>
        (language == LanguageCodes.Arabic ? ar : language == LanguageCodes.Hebrew ? he : en) ?? en;
}
