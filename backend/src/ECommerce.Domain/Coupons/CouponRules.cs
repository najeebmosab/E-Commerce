namespace ECommerce.Domain.Coupons;

public static class CouponStates
{
    public const string Active = "active";
    public const string Scheduled = "scheduled";
    public const string Expired = "expired";
    public const string Inactive = "inactive";
    public const string Exhausted = "exhausted";
}

public static class CouponRejections
{
    public const string NotFound = "not_found";
    public const string Inactive = "inactive";
    public const string NotStarted = "not_started";
    public const string Expired = "expired";
    public const string BelowMinimum = "below_minimum";
    public const string UsedUp = "used_up";
}

/// <summary>When a coupon may be used (BR-PRC-04). A coupon is valid from its start up to, not including, its end.</summary>
public static class CouponRules
{
    public const int MaxCodeLength = 32;

    /// <summary>The reason a coupon cannot be used now, or null when it can.</summary>
    public static string? Reject(Coupon coupon, decimal subtotal, DateTime nowUtc)
    {
        if (!coupon.IsActive)
        {
            return CouponRejections.Inactive;
        }

        if (nowUtc < coupon.StartsAtUtc)
        {
            return CouponRejections.NotStarted;
        }

        if (nowUtc >= coupon.EndsAtUtc)
        {
            return CouponRejections.Expired;
        }

        if (coupon.UsageLimit is { } limit && coupon.RedeemedCount >= limit)
        {
            return CouponRejections.UsedUp;
        }

        return coupon.MinSubtotal is { } minimum && subtotal < minimum ? CouponRejections.BelowMinimum : null;
    }

    public static string State(Coupon coupon, DateTime nowUtc) =>
        !coupon.IsActive ? CouponStates.Inactive
        : nowUtc >= coupon.EndsAtUtc ? CouponStates.Expired
        : nowUtc < coupon.StartsAtUtc ? CouponStates.Scheduled
        : coupon.UsageLimit is { } limit && coupon.RedeemedCount >= limit ? CouponStates.Exhausted
        : CouponStates.Active;
}
