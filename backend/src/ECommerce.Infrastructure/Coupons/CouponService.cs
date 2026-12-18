using ECommerce.Application.Common;
using ECommerce.Application.Features.Coupons;
using ECommerce.Domain.Coupons;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using CouponEntity = ECommerce.Domain.Coupons.Coupon;
using CouponView = ECommerce.Application.Features.Coupons.Coupon;

namespace ECommerce.Infrastructure.Coupons;

/// <summary>
/// An administrator's coupons. Using one is counted at order placement, not here; editing a coupon never
/// changes an order that has already used it (BR-ORD-05).
/// </summary>
internal sealed class CouponService(AppDbContext db, AuditTrail audit, TimeProvider time) : ICouponService
{
    private const string UniqueCode = "UQ_Coupons_Code";

    private DateTime Now => time.GetUtcNow().UtcDateTime;

    public async Task<CouponPage> ListAsync(CouponQuery query, CancellationToken cancellationToken)
    {
        var total = await db.Coupons.CountAsync(cancellationToken);
        var rows = await db.Coupons.AsNoTracking().OrderByDescending(c => c.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .ToListAsync(cancellationToken);
        var now = Now;
        return new CouponPage(
            rows.Select(c => ToView(c, now)).ToList(), query.Page, query.PageSize, total,
            (total + query.PageSize - 1) / query.PageSize);
    }

    public async Task<Result<CouponView>> GetAsync(int id, CancellationToken cancellationToken) =>
        await db.Coupons.AsNoTracking().SingleOrDefaultAsync(c => c.Id == id, cancellationToken) is { } coupon
            ? ToView(coupon, Now)
            : AppError.NotFound;

    public Task<Result<CouponView>> CreateAsync(CouponInput input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<CouponView>(async () =>
        {
            var problems = Check(input);
            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            var coupon = new CouponEntity { CreatedAtUtc = Now };
            Apply(coupon, input);
            db.Coupons.Add(coupon);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException exception) when (CatalogSupport.Violates(exception, UniqueCode))
            {
                return AppError.DuplicateCode;
            }

            audit.Add("coupon.created", "Coupon", coupon.Id, new { coupon.Code, type = coupon.Type.ToString(), coupon.Value });
            await db.SaveChangesAsync(cancellationToken);
            return ToView(coupon, Now);
        }, cancellationToken);

    public Task<Result<CouponView>> UpdateAsync(int id, CouponInput input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<CouponView>(async () =>
        {
            var coupon = await db.Coupons.SingleOrDefaultAsync(c => c.Id == id, cancellationToken);
            if (coupon is null)
            {
                return AppError.NotFound;
            }

            var problems = Check(input);
            if (!CatalogSupport.ExpectVersion(db, coupon, input.RowVersion, problems))
            {
                return CatalogSupport.Invalid(problems);
            }

            var code = input.Code!.Trim();
            // The code is what customers and invoices know it by: once used it stays (FR-PRC-03).
            var used = coupon.RedeemedCount > 0
                || await db.CouponRedemptions.AnyAsync(r => r.CouponId == id, cancellationToken);
            if (used && !string.Equals(coupon.Code, code, StringComparison.Ordinal))
            {
                problems.Add(new FieldProblem("code", "not_allowed"));
            }

            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            if (input.UsageLimit is { } limit && limit < coupon.RedeemedCount)
            {
                return AppError.UsageLimitBelowRedeemed;
            }

            Apply(coupon, input);
            // Written even when nothing but a stored value changes, so that the version is always checked.
            db.Entry(coupon).Property(c => c.Code).IsModified = true;
            try
            {
                audit.Add("coupon.updated", "Coupon", coupon.Id, new
                {
                    coupon.Code, type = coupon.Type.ToString(), coupon.Value, coupon.IsActive,
                });
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateException exception) when (CatalogSupport.Violates(exception, UniqueCode))
            {
                return AppError.DuplicateCode;
            }

            return ToView(coupon, Now);
        }, cancellationToken);

    private static List<FieldProblem> Check(CouponInput input)
    {
        var problems = new List<FieldProblem>();
        var code = input.Code?.Trim() ?? "";
        if (code.Length == 0)
        {
            problems.Add(new FieldProblem("code", "required"));
        }
        else if (code.Length > CouponRules.MaxCodeLength)
        {
            problems.Add(new FieldProblem("code", "too_long"));
        }
        else if (!code.All(ch => char.IsAsciiLetterOrDigit(ch) || ch is '-' or '_'))
        {
            problems.Add(new FieldProblem("code", "invalid_format"));
        }

        if (input.Value is { } value && input.Type is { } type)
        {
            var percent = type == CouponType.Percent;
            if (percent ? value is < 1 or > 100 : value <= 0)
            {
                problems.Add(new FieldProblem("value", "out_of_range"));
            }

            if (decimal.Round(value, 2) != value)
            {
                problems.Add(new FieldProblem("value", "invalid_format"));
            }
        }

        if (input.MinSubtotal is { } minimum && decimal.Round(minimum, 2) != minimum)
        {
            problems.Add(new FieldProblem("minSubtotal", "invalid_format"));
        }

        if (input.StartsAt is { } start && input.EndsAt is { } end && Utc(end) <= Utc(start))
        {
            problems.Add(new FieldProblem("endsAt", "out_of_range"));
        }

        return problems;
    }

    private static void Apply(CouponEntity coupon, CouponInput input)
    {
        coupon.Code = input.Code!.Trim();
        coupon.Type = input.Type!.Value;
        coupon.Value = input.Value!.Value;
        coupon.MinSubtotal = input.MinSubtotal;
        coupon.UsageLimit = input.UsageLimit;
        coupon.StartsAtUtc = Utc(input.StartsAt!.Value);
        coupon.EndsAtUtc = Utc(input.EndsAt!.Value);
        coupon.IsActive = input.IsActive!.Value;
    }

    /// <summary>A time without an offset is taken as UTC; one with an offset is converted.</summary>
    private static DateTime Utc(DateTime value) =>
        value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : DateTime.SpecifyKind(value, DateTimeKind.Utc);

    private static CouponView ToView(CouponEntity c, DateTime now) =>
        new(c.Id, c.Code, c.Type, c.Value, c.MinSubtotal, c.UsageLimit, c.RedeemedCount, c.StartsAtUtc, c.EndsAtUtc,
            c.IsActive, CouponRules.State(c, now), CatalogSupport.Version(c.RowVersion));
}
