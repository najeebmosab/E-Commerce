using ECommerce.Domain.Coupons;

namespace ECommerce.Domain.Orders;

/// <summary>What an order costs, worked out from the subtotal. Pure: no database, no clock (BR-PRC-02 to 06, BR-CHK-03).</summary>
public sealed record OrderAmounts(
    decimal Subtotal, decimal Discount, decimal DeliveryFee, decimal Total, decimal TaxRate, decimal TaxAmount);

public static class OrderMoney
{
    /// <summary>Half up, away from zero, to the agorot.</summary>
    public static decimal Round(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

    /// <summary>
    /// A percentage is rounded half up and a fixed amount is what it says; neither is ever more than the
    /// subtotal, and neither touches delivery.
    /// </summary>
    public static decimal Discount(CouponType type, decimal value, decimal subtotal)
    {
        var amount = type == CouponType.Percent ? Round(subtotal * value / 100m) : value;
        return Math.Min(amount, subtotal);
    }

    /// <summary>Free from the threshold up, compared with what is left after the discount (BR-CHK-03). Nothing to send, nothing to charge.</summary>
    public static decimal DeliveryFee(decimal subtotal, decimal discount, decimal fee, decimal? freeThreshold) =>
        subtotal <= 0 || (freeThreshold is { } free && subtotal - discount >= free) ? 0 : fee;

    /// <summary>Prices include tax (BR-PRC-06): the tax is the part of the total that is tax.</summary>
    public static decimal TaxIncluded(decimal total, decimal taxRate) => Round(total * taxRate / (100m + taxRate));

    public static OrderAmounts Calculate(
        decimal subtotal, decimal discount, decimal deliveryFee, decimal? freeThreshold, decimal taxRate)
    {
        var fee = DeliveryFee(subtotal, discount, deliveryFee, freeThreshold);
        var total = subtotal - discount + fee;
        return new OrderAmounts(subtotal, discount, fee, total, taxRate, TaxIncluded(total, taxRate));
    }
}
