using ECommerce.Application.Features.Carts;
using ECommerce.Application.Features.Checkout;
using ECommerce.Domain.Coupons;
using ECommerce.Domain.Orders;

namespace ECommerce.Infrastructure.Checkout;

/// <summary>The store figures a price depends on, read once.</summary>
internal sealed record PricingSettings(decimal DeliveryFee, decimal? FreeDeliveryThreshold, decimal TaxRate);

/// <summary>One way to turn a priced cart and a coupon into a quote, for the quote endpoint and for placing an order.</summary>
internal static class QuoteBuilder
{
    public static Quote Build(Cart cart, Coupon? coupon, PricingSettings store)
    {
        var discount = coupon is null ? 0m : OrderMoney.Discount(coupon.Type, coupon.Value, cart.Subtotal);
        var amounts = OrderMoney.Calculate(cart.Subtotal, discount, store.DeliveryFee, store.FreeDeliveryThreshold, store.TaxRate);
        return new Quote(
            cart.Lines, amounts.Subtotal, amounts.Discount, coupon?.Code, amounts.DeliveryFee, amounts.Total,
            amounts.TaxRate, amounts.TaxAmount, TaxIncluded: true, PaymentRequired: amounts.Total > 0);
    }
}
