using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Domain.Coupons;

namespace ECommerce.Application.Features.Coupons;

/// <summary>A coupon as an administrator writes it (BR-PRC-03, BR-PRC-04). Past orders are never touched by a change.</summary>
public sealed class CouponInput
{
    [Required(ErrorMessage = "required"), MaxLength(CouponRules.MaxCodeLength, ErrorMessage = "too_long")]
    public string? Code { get; init; }

    [Required(ErrorMessage = "required")]
    public CouponType? Type { get; init; }

    [Required(ErrorMessage = "required"), Range(0.01, 100000000, ErrorMessage = "out_of_range")]
    public decimal? Value { get; init; }

    [Range(0, 100000000, ErrorMessage = "out_of_range")]
    public decimal? MinSubtotal { get; init; }

    [Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int? UsageLimit { get; init; }

    [Required(ErrorMessage = "required")]
    public DateTime? StartsAt { get; init; }

    [Required(ErrorMessage = "required")]
    public DateTime? EndsAt { get; init; }

    [Required(ErrorMessage = "required")]
    public bool? IsActive { get; init; }

    /// <summary>Required when editing; ignored when creating.</summary>
    public string? RowVersion { get; init; }
}

public sealed record Coupon(
    int Id, string Code, CouponType Type, decimal Value, decimal? MinSubtotal, int? UsageLimit, int RedeemedCount,
    DateTime StartsAt, DateTime EndsAt, bool IsActive, string State, string RowVersion);

public sealed record CouponPage(IReadOnlyList<Coupon> Items, int Page, int PageSize, int TotalItems, int TotalPages);

public sealed class CouponQuery
{
    [Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    [Range(1, 100, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = 20;
}

public interface ICouponService
{
    Task<CouponPage> ListAsync(CouponQuery query, CancellationToken cancellationToken);
    Task<Result<Coupon>> GetAsync(int id, CancellationToken cancellationToken);
    Task<Result<Coupon>> CreateAsync(CouponInput input, CancellationToken cancellationToken);
    Task<Result<Coupon>> UpdateAsync(int id, CouponInput input, CancellationToken cancellationToken);
}
