using ECommerce.Application.Abstractions;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Carts;
using ECommerce.Application.Features.Checkout;
using ECommerce.Domain.Coupons;
using ECommerce.Infrastructure.Carts;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Checkout;

/// <summary>
/// Prices the caller's own cart from the database. The client sends a coupon code and nothing else; every price,
/// fee, discount and tax figure comes from here (BR-CART-04, BR-PRC-02 to 06). Nothing is stored or reserved.
/// </summary>
internal sealed class CheckoutService(AppDbContext db, CartPricer pricer, ICurrentUser caller, TimeProvider time)
    : ICheckoutService
{
    public async Task<Result<Quote>> QuoteAsync(QuoteRequest request, string language, CancellationToken cancellationToken)
    {
        var cart = await pricer.PriceCustomerCartAsync(caller.UserId, language, cancellationToken);
        if (cart.Lines.Count == 0)
        {
            return AppError.CartEmpty;
        }

        // A line the customer must first change blocks checkout; a changed price does not, it is simply the new price.
        if (cart.Lines.Any(line => line.Issue is CartIssues.Unavailable or CartIssues.QuantityCapped))
        {
            return AppError.CartItemUnavailable;
        }

        var coupon = (Coupon?)null;
        var wanted = request.CouponCode?.Trim();
        if (!string.IsNullOrEmpty(wanted))
        {
            var found = await db.Coupons.AsNoTracking().SingleOrDefaultAsync(c => c.Code == wanted, cancellationToken);
            var reason = found is null
                ? CouponRejections.NotFound
                : CouponRules.Reject(found, cart.Subtotal, time.GetUtcNow().UtcDateTime);
            if (reason is not null)
            {
                return CouponInvalid(reason);
            }

            coupon = found;
        }

        var store = await StoreAsync(db, cancellationToken);
        return QuoteBuilder.Build(cart, coupon, store);
    }

    public static Failure CouponInvalid(string reason) =>
        new(AppError.CouponInvalid, null, new Dictionary<string, object> { ["reason"] = reason });

    public static Task<PricingSettings> StoreAsync(AppDbContext db, CancellationToken cancellationToken) =>
        db.StoreSettings.AsNoTracking()
            .Select(s => new PricingSettings(s.DeliveryFee, s.FreeDeliveryThreshold, s.TaxRate))
            .SingleAsync(cancellationToken);
}
