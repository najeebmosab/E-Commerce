using ECommerce.Domain.Coupons;

namespace ECommerce.UnitTests;

/// <summary>When a coupon can be used (BR-PRC-04).</summary>
public class CouponRulesTests
{
    private static readonly DateTime Start = new(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime End = new(2026, 12, 31, 0, 0, 0, DateTimeKind.Utc);

    private static Coupon Coupon(bool active = true, decimal? min = null, int? limit = null, int used = 0) => new()
    {
        Code = "SAVE", Type = CouponType.Percent, Value = 10, IsActive = active, MinSubtotal = min,
        UsageLimit = limit, RedeemedCount = used, StartsAtUtc = Start, EndsAtUtc = End,
    };

    [Fact]
    public void A_coupon_is_valid_from_its_start_up_to_but_not_including_its_end()
    {
        Assert.Null(CouponRules.Reject(Coupon(), 100, Start));
        Assert.Null(CouponRules.Reject(Coupon(), 100, End.AddMilliseconds(-1)));
        Assert.Equal("not_started", CouponRules.Reject(Coupon(), 100, Start.AddMilliseconds(-1)));
        Assert.Equal("expired", CouponRules.Reject(Coupon(), 100, End));
    }

    [Fact]
    public void An_inactive_coupon_is_refused_before_anything_else()
    {
        Assert.Equal("inactive", CouponRules.Reject(Coupon(active: false, min: 1000, limit: 1, used: 1), 1, End.AddDays(1)));
    }

    [Fact]
    public void The_minimum_is_inclusive_and_the_limit_is_reached_at_the_count()
    {
        Assert.Null(CouponRules.Reject(Coupon(min: 100m), 100m, Start));
        Assert.Equal("below_minimum", CouponRules.Reject(Coupon(min: 100m), 99.99m, Start));
        Assert.Null(CouponRules.Reject(Coupon(limit: 3, used: 2), 100, Start));
        Assert.Equal("used_up", CouponRules.Reject(Coupon(limit: 3, used: 3), 100, Start));
        Assert.Null(CouponRules.Reject(Coupon(limit: null, used: 50000), 100, Start));
    }

    [Theory]
    [InlineData(false, 0, 0, "inactive")]
    [InlineData(true, -1, 0, "scheduled")]
    [InlineData(true, 40, 0, "expired")]
    [InlineData(true, 1, 5, "exhausted")]
    [InlineData(true, 1, 4, "active")]
    public void The_state_is_derived_from_the_coupon_and_the_time(bool active, int daysAfterStart, int used, string state)
    {
        var coupon = Coupon(active, limit: 5, used: used);

        Assert.Equal(state, CouponRules.State(coupon, daysAfterStart < 0 ? Start.AddDays(-1) : Start.AddDays(daysAfterStart)));
    }
}
