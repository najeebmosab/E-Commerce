namespace ECommerce.Domain.Coupons;

public enum CouponType { Percent, Fixed }

public class Coupon
{
    public int Id { get; set; }
    public string Code { get; set; } = null!;
    public CouponType Type { get; set; }
    public decimal Value { get; set; }
    public decimal? MinSubtotal { get; set; }
    public int? UsageLimit { get; set; }
    public int RedeemedCount { get; set; }
    public DateTime StartsAtUtc { get; set; }
    public DateTime EndsAtUtc { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
}

public class CouponRedemption
{
    public int Id { get; set; }
    public int CouponId { get; set; }
    public int OrderId { get; set; }
    public decimal DiscountAmount { get; set; }
    public DateTime RedeemedAtUtc { get; set; }
    public DateTime? ReleasedAtUtc { get; set; }
}
