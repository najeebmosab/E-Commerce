using ECommerce.Domain.Coupons;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Inventory;

/// <summary>
/// The only code that changes a stock quantity: one conditional, relative update, so that it neither overwrites
/// another change nor goes below zero, and it holds the row until the transaction ends (TRANSACTION_STRATEGY).
/// Callers take variants in ascending order and write the movement themselves.
/// </summary>
public interface IStockWriter
{
    /// <summary>The quantity after the change, or null when it would go below zero or the variant has no stock row.</summary>
    Task<int?> ChangeAsync(int variantId, int change, DateTime now, CancellationToken cancellationToken);
}

public sealed class StockWriter(AppDbContext db) : IStockWriter
{
    public async Task<int?> ChangeAsync(int variantId, int change, DateTime now, CancellationToken cancellationToken)
    {
        var after = await db.Database.SqlQuery<int>($"""
            UPDATE InventoryItems SET Quantity = Quantity + {change}, UpdatedAtUtc = {now}
            OUTPUT inserted.Quantity AS [Value]
            WHERE VariantId = {variantId} AND Quantity + {change} >= 0
            """).ToListAsync(cancellationToken);
        return after.Count == 0 ? null : after[0];
    }
}

/// <summary>Counts and releases coupon uses; the last step of the lock order.</summary>
public interface ICouponWriter
{
    /// <summary>
    /// Takes one use if the coupon is still valid for this subtotal and still is the coupon the price was worked
    /// out with (type and value). False means someone else took the last use, or it was edited or switched off.
    /// </summary>
    Task<bool> RedeemAsync(
        int couponId, CouponType type, decimal value, decimal subtotal, DateTime now, CancellationToken cancellationToken);
}

public sealed class CouponWriter(AppDbContext db) : ICouponWriter
{
    public async Task<bool> RedeemAsync(
        int couponId, CouponType type, decimal value, decimal subtotal, DateTime now, CancellationToken cancellationToken)
    {
        var typeName = type.ToString();
        var rows = await db.Database.ExecuteSqlAsync($"""
            UPDATE Coupons SET RedeemedCount = RedeemedCount + 1
            WHERE Id = {couponId} AND IsActive = 1 AND [Type] = {typeName} AND [Value] = {value}
              AND StartsAtUtc <= {now} AND EndsAtUtc > {now}
              AND (MinSubtotal IS NULL OR MinSubtotal <= {subtotal})
              AND (UsageLimit IS NULL OR RedeemedCount < UsageLimit)
            """, cancellationToken);
        return rows == 1;
    }
}
