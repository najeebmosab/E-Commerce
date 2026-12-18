using ECommerce.Domain.Coupons;
using ECommerce.Domain.Orders;

namespace ECommerce.UnitTests;

/// <summary>The money rules of BR-PRC-02 to 06 and BR-CHK-03, with no database.</summary>
public class OrderMoneyTests
{
    [Theory]
    [InlineData(210.00, 32.03)] // AC-PRC-04
    [InlineData(118.00, 18.00)]
    [InlineData(0.00, 0.00)]
    [InlineData(0.01, 0.00)]
    [InlineData(0.04, 0.01)] // 0.0061 rounds up to 0.01
    [InlineData(100.00, 15.25)]
    public void Tax_is_the_part_of_a_tax_inclusive_total_that_is_tax(double total, double tax) =>
        Assert.Equal((decimal)tax, OrderMoney.TaxIncluded((decimal)total, 18m));

    [Fact]
    public void Rounding_is_half_up()
    {
        Assert.Equal(0.13m, OrderMoney.Round(0.125m));
        Assert.Equal(0.12m, OrderMoney.Round(0.1249m));
        Assert.Equal(2.01m, OrderMoney.Round(2.005m));
    }

    [Theory]
    [InlineData(CouponType.Percent, 10, 99.95, 10.00)] // 9.995 rounds up
    [InlineData(CouponType.Percent, 100, 80, 80)]
    [InlineData(CouponType.Percent, 15, 33.33, 5.00)] // 4.9995
    [InlineData(CouponType.Fixed, 25, 100, 25)]
    [InlineData(CouponType.Fixed, 500, 120, 120)] // never more than the subtotal
    [InlineData(CouponType.Fixed, 5, 0, 0)]
    public void A_discount_is_rounded_and_never_more_than_the_subtotal(CouponType type, double value, double subtotal, double expected) =>
        Assert.Equal((decimal)expected, OrderMoney.Discount(type, (decimal)value, (decimal)subtotal));

    [Theory]
    [InlineData(299.99, 0, 30)]
    [InlineData(300.00, 0, 0)]
    [InlineData(300.01, 0, 0)]
    [InlineData(320.00, 32, 30)] // 288 after a 10 % coupon is under the threshold (BR-CHK-03)
    [InlineData(332.00, 32, 0)] // 300 after it is not
    [InlineData(0, 0, 0)] // nothing to deliver
    public void Delivery_is_free_from_the_threshold_judged_after_the_discount(double subtotal, double discount, double fee) =>
        Assert.Equal((decimal)fee, OrderMoney.DeliveryFee((decimal)subtotal, (decimal)discount, 30m, 300m));

    [Fact]
    public void Without_a_threshold_delivery_is_never_free()
    {
        Assert.Equal(30m, OrderMoney.DeliveryFee(5000m, 0m, 30m, null));
    }

    [Fact]
    public void A_total_is_the_discounted_subtotal_plus_delivery_and_includes_tax()
    {
        var order = OrderMoney.Calculate(subtotal: 180m, discount: 0m, deliveryFee: 30m, freeThreshold: 300m, taxRate: 18m);

        Assert.Equal((180m, 0m, 30m, 210m, 18m, 32.03m),
            (order.Subtotal, order.Discount, order.DeliveryFee, order.Total, order.TaxRate, order.TaxAmount));
    }

    [Fact]
    public void A_coupon_does_not_discount_delivery()
    {
        var order = OrderMoney.Calculate(100m, OrderMoney.Discount(CouponType.Percent, 100, 100m), 30m, 300m, 18m);

        Assert.Equal((100m, 30m, 30m), (order.Discount, order.DeliveryFee, order.Total));
    }

    [Fact]
    public void A_zero_total_needs_no_delivery_fee_and_has_no_tax()
    {
        var order = OrderMoney.Calculate(100m, 100m, deliveryFee: 0m, freeThreshold: null, taxRate: 18m);

        Assert.Equal((0m, 0m), (order.Total, order.TaxAmount));
    }

    [Fact]
    public void The_tax_rate_in_force_is_used_not_a_fixed_one()
    {
        Assert.Equal(OrderMoney.Round(118m * 17m / 117m), OrderMoney.Calculate(118m, 0m, 0m, null, 17m).TaxAmount);
    }
}
