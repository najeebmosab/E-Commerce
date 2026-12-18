using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Carts;
using ECommerce.Domain.Coupons;

namespace ECommerce.Application.Features.Checkout;

/// <summary>What the customer may say about a quote: only a coupon code. Never a price, a total or a tax.</summary>
public sealed class QuoteRequest
{
    [MaxLength(CouponRules.MaxCodeLength, ErrorMessage = "too_long")]
    public string? CouponCode { get; init; }
}

/// <summary>
/// The price of the caller's cart, worked out by the server (BR-PRC-02 to 06). <paramref name="PaymentRequired"/> is false
/// for a zero total, which is confirmed and paid without a payment attempt (DEC-020).
/// </summary>
public sealed record Quote(
    IReadOnlyList<CartLine> Lines, decimal Subtotal, decimal Discount, string? CouponCode, decimal DeliveryFee,
    decimal Total, decimal TaxRate, decimal TaxAmount, bool TaxIncluded, bool PaymentRequired);

public interface ICheckoutService
{
    Task<Result<Quote>> QuoteAsync(QuoteRequest request, string language, CancellationToken cancellationToken);
}
