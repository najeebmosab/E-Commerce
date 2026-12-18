using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using ECommerce.Application.Abstractions;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Application.Features.Orders;
using ECommerce.Domain.Common;
using ECommerce.Domain.Coupons;
using ECommerce.Domain.Inventory;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Carts;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Checkout;
using ECommerce.Infrastructure.Identity;
using ECommerce.Infrastructure.Inventory;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using DomainInvoice = ECommerce.Domain.Orders.Invoice;

namespace ECommerce.Infrastructure.Orders;

/// <summary>
/// The customer's orders. Placing one is transaction T1 of docs/database/TRANSACTION_STRATEGY.md: lock order
/// user, cart, order, stock (ascending variant), coupon, so that no two requests can wait on each other.
/// </summary>
internal sealed class OrderService(
    AppDbContext db, CartPricer pricer, IStockWriter stock, ICouponWriter coupons, ICurrentUser caller, TimeProvider time)
    : IOrderService
{
    private const string UniqueIdempotency = "UQ_Orders_Customer_IdempotencyKey";

    private DateTime Now => time.GetUtcNow().UtcDateTime;

    public async Task<Result<PlacedOrder>> PlaceAsync(
        PlaceOrderRequest request, Guid idempotencyKey, string language, CancellationToken cancellationToken)
    {
        var hash = HashOf(request);
        try
        {
            var placed = await db.InTransactionAsync<PlacedOrder>(
                () => PlaceInTransactionAsync(request, idempotencyKey, hash, language, cancellationToken), cancellationToken);
            return placed.Failure is not null ? placed : new PlacedOrder(await DescribeAsync(placed.Value!.Order.OrderNumber, language, cancellationToken), placed.Value.Replayed);
        }
        catch (DbUpdateException exception) when (CatalogSupport.Violates(exception, UniqueIdempotency))
        {
            // Only possible if two copies ran outside the customer lock; the other one won.
            db.ChangeTracker.Clear();
            var existing = await db.Orders.AsNoTracking()
                .Where(o => o.CustomerId == caller.UserId && o.IdempotencyKey == idempotencyKey)
                .Select(o => new { o.OrderNumber, o.RequestHash })
                .SingleAsync(cancellationToken);
            return existing.RequestHash.AsSpan().SequenceEqual(hash)
                ? new PlacedOrder(await DescribeAsync(existing.OrderNumber, language, cancellationToken), Replayed: true)
                : AppError.IdempotencyKeyReused;
        }
    }

    private async Task<Result<PlacedOrder>> PlaceInTransactionAsync(
        PlaceOrderRequest request, Guid key, byte[] hash, string language, CancellationToken cancellationToken)
    {
        var customerId = caller.UserId;
        await db.LockUserAsync(customerId, cancellationToken);
        var customer = await db.Users.AsNoTracking().Where(u => u.Id == customerId)
            .Select(u => new { u.FullName, u.Email, u.IsActive }).SingleOrDefaultAsync(cancellationToken);
        if (customer is null)
        {
            return AppError.NotFound;
        }

        if (!customer.IsActive)
        {
            return AppError.AccountDeactivated;
        }

        _ = await db.Database
            .SqlQuery<int>($"SELECT Id AS [Value] FROM Carts WITH (UPDLOCK, ROWLOCK) WHERE CustomerId = {customerId}")
            .ToListAsync(cancellationToken);

        // A repeat of a request that has been answered gets the same answer, before anything else is read.
        var earlier = await db.Orders.AsNoTracking().Where(o => o.CustomerId == customerId && o.IdempotencyKey == key)
            .Select(o => new { o.OrderNumber, o.RequestHash }).SingleOrDefaultAsync(cancellationToken);
        if (earlier is not null)
        {
            return earlier.RequestHash.AsSpan().SequenceEqual(hash)
                ? new PlacedOrder(Stub(earlier.OrderNumber), Replayed: true)
                : AppError.IdempotencyKeyReused;
        }

        var address = await db.CustomerAddresses.AsNoTracking()
            .SingleOrDefaultAsync(a => a.Id == request.AddressId && a.UserId == customerId, cancellationToken);
        if (address is null)
        {
            return AppError.NotFound;
        }

        var wanted = await db.CartItems.AsNoTracking()
            .Where(i => db.Carts.Any(c => c.Id == i.CartId && c.CustomerId == customerId))
            .OrderBy(i => i.AddedAtUtc).ThenBy(i => i.VariantId)
            .Select(i => new { i.VariantId, i.Quantity })
            .ToListAsync(cancellationToken);
        if (wanted.Count == 0)
        {
            return AppError.CartEmpty;
        }

        var offers = await pricer.OffersAsync(wanted.Select(w => w.VariantId).ToList(), language, cancellationToken);
        if (wanted.Any(w => !offers.TryGetValue(w.VariantId, out var offer) || !offer.OnSale))
        {
            return AppError.CartItemUnavailable;
        }

        var now = Now;
        var store = await CheckoutService.StoreAsync(db, cancellationToken);
        var subtotal = wanted.Sum(w => offers[w.VariantId].Price * w.Quantity);
        Coupon? coupon = null;
        var code = request.CouponCode?.Trim();
        if (!string.IsNullOrEmpty(code))
        {
            coupon = await db.Coupons.AsNoTracking().SingleOrDefaultAsync(c => c.Code == code, cancellationToken);
            var reason = coupon is null ? CouponRejections.NotFound : CouponRules.Reject(coupon, subtotal, now);
            if (reason is not null)
            {
                return CheckoutService.CouponInvalid(reason);
            }
        }

        var discount = coupon is null ? 0m : OrderMoney.Discount(coupon.Type, coupon.Value, subtotal);
        var amounts = OrderMoney.Calculate(subtotal, discount, store.DeliveryFee, store.FreeDeliveryThreshold, store.TaxRate);
        if (amounts.Total != request.ExpectedTotal)
        {
            var cart = await pricer.PriceCustomerCartAsync(customerId, language, cancellationToken);
            return new Failure(AppError.TotalChanged, null, new Dictionary<string, object>
            {
                ["quote"] = QuoteBuilder.Build(cart, coupon, store),
            });
        }

        var snapshots = await SnapshotsAsync(wanted.Select(w => w.VariantId).ToList(), cancellationToken);
        var seller = await db.StoreSettings.AsNoTracking()
            .Select(s => new { s.StoreName, s.ContactEmail, s.ContactPhone, s.Address }).SingleAsync(cancellationToken);
        var (status, payment) = OrderLifecycle.Initial(request.PaymentMethod!.Value, amounts.Total);
        var number = (await db.Database.SqlQuery<int>($"SELECT NEXT VALUE FOR OrderNumberSequence AS [Value]")
            .ToListAsync(cancellationToken))[0];
        var order = new Order
        {
            OrderNumber = $"ORD-{number.ToString(CultureInfo.InvariantCulture)}",
            CustomerId = customerId,
            Status = status,
            PaymentStatus = payment,
            PaymentMethod = request.PaymentMethod.Value,
            LanguageCode = language,
            IdempotencyKey = key,
            RequestHash = hash,
            Subtotal = amounts.Subtotal,
            DiscountAmount = amounts.Discount,
            DeliveryFee = amounts.DeliveryFee,
            GrandTotal = amounts.Total,
            TaxRate = amounts.TaxRate,
            TaxAmount = amounts.TaxAmount,
            Currency = "ILS",
            CouponCode = coupon?.Code,
            ShipRecipientName = address.RecipientName,
            ShipPhone = address.Phone,
            ShipCity = address.City,
            ShipStreet = address.Street,
            ShipBuilding = address.Building,
            ShipPostalCode = address.PostalCode,
            ShipNotes = address.Notes,
            CustomerName = customer.FullName,
            CustomerEmail = customer.Email!,
            SellerName = seller.StoreName,
            SellerEmail = seller.ContactEmail,
            SellerPhone = seller.ContactPhone,
            SellerAddress = seller.Address,
            PlacedAtUtc = now,
            PaymentExpiresAtUtc = status == OrderStatus.PendingPayment ? now + OrderLifecycle.PaymentWindow : null,
            PaidAtUtc = payment == PaymentStatus.Paid ? now : null,
        };
        foreach (var line in wanted)
        {
            var offer = offers[line.VariantId];
            var shot = snapshots[line.VariantId];
            order.Items.Add(new OrderItem
            {
                VariantId = line.VariantId,
                ProductId = shot.ProductId,
                Sku = shot.Sku,
                ProductNameEn = Cut(shot.NameEn ?? offer.Name, 150)!,
                ProductNameAr = Cut(shot.NameAr, 150),
                ProductNameHe = Cut(shot.NameHe, 150),
                OptionsEn = Cut(shot.OptionsEn, 120),
                OptionsAr = Cut(shot.OptionsAr, 120),
                OptionsHe = Cut(shot.OptionsHe, 120),
                ImageStorageKey = offer.ImageKey,
                UnitPrice = offer.Price,
                Quantity = line.Quantity,
                LineTotal = offer.Price * line.Quantity,
            });
        }

        db.Orders.Add(order);
        await db.SaveChangesAsync(cancellationToken);

        // Stock, in ascending variant order so that two orders over the same variants cannot deadlock. A line that
        // cannot be had is noted and the rest tried, so that the customer is told about all of them at once.
        var shortLines = new List<Dictionary<string, object>>();
        foreach (var line in wanted.OrderBy(w => w.VariantId))
        {
            var after = await stock.ChangeAsync(line.VariantId, -line.Quantity, now, cancellationToken);
            if (after is null)
            {
                var available = await db.InventoryItems.AsNoTracking().Where(i => i.VariantId == line.VariantId)
                    .Select(i => i.Quantity).SingleOrDefaultAsync(cancellationToken);
                shortLines.Add(new Dictionary<string, object>
                {
                    ["variantId"] = line.VariantId, ["requested"] = line.Quantity, ["available"] = available,
                });
                continue;
            }

            db.StockMovements.Add(new StockMovement
            {
                VariantId = line.VariantId,
                Type = StockMovementType.OrderPlaced,
                QuantityChange = -line.Quantity,
                QuantityAfter = after.Value,
                OrderId = order.Id,
                ActorUserId = customerId,
                CreatedAtUtc = now,
            });
        }

        if (shortLines.Count > 0)
        {
            return new Failure(AppError.OutOfStock, null, new Dictionary<string, object> { ["lines"] = shortLines });
        }

        if (coupon is not null)
        {
            if (!await coupons.RedeemAsync(coupon.Id, coupon.Type, coupon.Value, subtotal, now, cancellationToken))
            {
                return AppError.CouponUnavailable;
            }

            db.CouponRedemptions.Add(new CouponRedemption
            {
                CouponId = coupon.Id, OrderId = order.Id, DiscountAmount = amounts.Discount, RedeemedAtUtc = now,
            });
        }

        db.OrderStatusHistory.Add(new OrderStatusHistory
        {
            OrderId = order.Id,
            FromStatus = null,
            ToStatus = status,
            PaymentStatusAfter = payment,
            ActorType = ActorType.Customer,
            ActorUserId = customerId,
            CreatedAtUtc = now,
        });
        if (status == OrderStatus.Confirmed)
        {
            var invoiceNumber = (await db.Database.SqlQuery<int>($"SELECT NEXT VALUE FOR InvoiceNumberSequence AS [Value]")
                .ToListAsync(cancellationToken))[0];
            db.Invoices.Add(new DomainInvoice
            {
                OrderId = order.Id,
                InvoiceNumber = $"INV-{invoiceNumber.ToString("D6", CultureInfo.InvariantCulture)}",
                IssuedAtUtc = now,
            });
        }

        // The cart is emptied in the same transaction (BR-CHK-05).
        await db.CartItems.Where(i => db.Carts.Any(c => c.Id == i.CartId && c.CustomerId == customerId))
            .ExecuteDeleteAsync(cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return new PlacedOrder(Stub(order.OrderNumber), Replayed: false);
    }

    public async Task<OrderPage> ListAsync(OrderQuery query, string language, CancellationToken cancellationToken)
    {
        var mine = db.Orders.AsNoTracking().Where(o => o.CustomerId == caller.UserId);
        var total = await mine.CountAsync(cancellationToken);
        var rows = await mine.OrderByDescending(o => o.PlacedAtUtc).ThenByDescending(o => o.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(o => new
            {
                o.OrderNumber, o.Status, o.PaymentStatus, o.PaymentMethod, o.PlacedAtUtc, o.GrandTotal,
                Count = o.Items.Sum(i => i.Quantity),
                First = o.Items.OrderBy(i => i.Id).Select(i => new { i.ProductNameEn, i.ProductNameAr, i.ProductNameHe, i.ImageStorageKey })
                    .FirstOrDefault(),
            })
            .ToListAsync(cancellationToken);
        var items = rows.Select(r => new OrderSummary(
            r.OrderNumber, r.Status, r.PaymentStatus, r.PaymentMethod, r.PlacedAtUtc, r.GrandTotal, r.Count,
            r.First is null ? "" : Pick(language, r.First.ProductNameEn, r.First.ProductNameAr, r.First.ProductNameHe)!,
            r.First?.ImageStorageKey is { } key ? MediaUrl.For(key) : null)).ToList();
        return new OrderPage(items, query.Page, query.PageSize, total, (total + query.PageSize - 1) / query.PageSize);
    }

    public async Task<Result<OrderView>> GetAsync(string orderNumber, string language, CancellationToken cancellationToken)
    {
        if (!await db.Orders.AnyAsync(o => o.OrderNumber == orderNumber && o.CustomerId == caller.UserId, cancellationToken))
        {
            return AppError.NotFound;
        }

        return await DescribeAsync(orderNumber, language, cancellationToken);
    }

    public async Task<Result<Application.Features.Orders.Invoice>> GetInvoiceAsync(
        string orderNumber, string language, CancellationToken cancellationToken)
    {
        var found = await (
            from o in db.Orders.AsNoTracking()
            join i in db.Invoices.AsNoTracking() on o.Id equals i.OrderId
            where o.OrderNumber == orderNumber && o.CustomerId == caller.UserId
            select new
            {
                i.InvoiceNumber, i.IssuedAtUtc, i.CancelledAtUtc, o.SellerName, o.SellerEmail, o.SellerPhone,
                o.SellerAddress, o.CustomerName, o.CustomerEmail,
            }).SingleOrDefaultAsync(cancellationToken);
        if (found is null)
        {
            return AppError.NotFound;
        }

        return new Application.Features.Orders.Invoice(
            found.InvoiceNumber, found.IssuedAtUtc, found.CancelledAtUtc, found.SellerName, found.SellerEmail,
            found.SellerPhone, found.SellerAddress, found.CustomerName, found.CustomerEmail,
            await DescribeAsync(orderNumber, language, cancellationToken), IsDemonstration: true);
    }

    /// <summary>The order as the customer sees it. The caller has already shown that it is theirs.</summary>
    private async Task<OrderView> DescribeAsync(string orderNumber, string language, CancellationToken cancellationToken)
    {
        var order = await db.Orders.AsNoTracking().Include(o => o.Items.OrderBy(i => i.Id))
            .SingleAsync(o => o.OrderNumber == orderNumber && o.CustomerId == caller.UserId, cancellationToken);
        var timeline = await db.OrderStatusHistory.AsNoTracking().Where(h => h.OrderId == order.Id)
            .OrderBy(h => h.CreatedAtUtc).ThenBy(h => h.Id)
            .Select(h => new TimelineEntry(h.ToStatus.ToString(), h.PaymentStatusAfter.ToString(), h.CreatedAtUtc, h.Reason))
            .ToListAsync(cancellationToken);
        var attempts = (await db.PaymentAttempts.AsNoTracking().Where(a => a.OrderId == order.Id)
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
            OrderLifecycle.CanPay(order.Status, order.PaymentStatus, order.PaymentMethod, order.PaymentExpiresAtUtc, Now),
            hasInvoice);
    }

    private sealed record Snapshot(
        int ProductId, string Sku, string? NameEn, string? NameAr, string? NameHe, string? OptionsEn, string? OptionsAr,
        string? OptionsHe);

    /// <summary>What an order line keeps of its product, in every language, so that it never changes afterwards (BR-ORD-05).</summary>
    private async Task<Dictionary<int, Snapshot>> SnapshotsAsync(IReadOnlyCollection<int> variantIds, CancellationToken cancellationToken)
    {
        var variants = await db.ProductVariants.AsNoTracking().Where(v => variantIds.Contains(v.Id))
            .Select(v => new { v.Id, v.ProductId, v.Sku, v.Option1ValueId, v.Option2ValueId }).ToListAsync(cancellationToken);
        var productIds = variants.Select(v => v.ProductId).Distinct().ToList();
        var names = await db.ProductTranslations.AsNoTracking().Where(t => productIds.Contains(t.ProductId))
            .Select(t => new { t.ProductId, t.LanguageCode, t.Name }).ToListAsync(cancellationToken);
        var valueIds = variants.SelectMany(v => new[] { v.Option1ValueId, v.Option2ValueId }).OfType<int>().Distinct().ToList();
        var values = await db.ProductOptionValueTranslations.AsNoTracking().Where(t => valueIds.Contains(t.OptionValueId))
            .Select(t => new { t.OptionValueId, t.LanguageCode, t.Name }).ToListAsync(cancellationToken);

        string? Name(int productId, string lang) =>
            names.FirstOrDefault(n => n.ProductId == productId && n.LanguageCode == lang)?.Name;
        string? Options(int? first, int? second, string lang)
        {
            var parts = new[] { first, second }.OfType<int>()
                .Select(id => values.FirstOrDefault(v => v.OptionValueId == id && v.LanguageCode == lang)?.Name)
                .OfType<string>().ToList();
            return parts.Count == 0 ? null : string.Join(" / ", parts);
        }

        return variants.ToDictionary(v => v.Id, v => new Snapshot(
            v.ProductId, v.Sku, Name(v.ProductId, LanguageCodes.English), Name(v.ProductId, LanguageCodes.Arabic),
            Name(v.ProductId, LanguageCodes.Hebrew),
            Options(v.Option1ValueId, v.Option2ValueId, LanguageCodes.English),
            Options(v.Option1ValueId, v.Option2ValueId, LanguageCodes.Arabic),
            Options(v.Option1ValueId, v.Option2ValueId, LanguageCodes.Hebrew)));
    }

    /// <summary>The same request again, whatever order the fields arrive in, hashes to the same value.</summary>
    private static byte[] HashOf(PlaceOrderRequest request)
    {
        var text = string.Join('|',
            request.AddressId!.Value.ToString(CultureInfo.InvariantCulture),
            request.PaymentMethod!.Value,
            (request.CouponCode?.Trim() ?? "").ToUpperInvariant(),
            request.ExpectedTotal!.Value.ToString("0.00", CultureInfo.InvariantCulture));
        return SHA256.HashData(Encoding.UTF8.GetBytes(text));
    }

    private static string? Pick(string language, string? en, string? ar, string? he) =>
        (language == LanguageCodes.Arabic ? ar : language == LanguageCodes.Hebrew ? he : en) ?? en;

    private static string? Cut(string? text, int length) => text is null || text.Length <= length ? text : text[..length];

    /// <summary>Carries only the number out of the transaction; the page is described after it commits.</summary>
    private static OrderView Stub(string orderNumber) => new(
        orderNumber, OrderStatus.PendingPayment, PaymentStatus.Pending, PaymentMethod.CashOnDelivery, default, null, [],
        0, 0, null, 0, 0, 0, 0, true, new OrderAddress("", "", "", "", "", null, null), [], [], false, false, false);
}
