using ECommerce.Domain.Carts;
using ECommerce.Domain.Catalog;
using ECommerce.Domain.Coupons;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ECommerce.Infrastructure.Persistence.Configurations;

internal sealed class CartConfiguration : IEntityTypeConfiguration<Cart>
{
    public void Configure(EntityTypeBuilder<Cart> cart)
    {
        cart.ToTable("Carts");
        cart.Property(x => x.UpdatedAtUtc).DefaultUtcNow("Carts", "UpdatedAtUtc");
        cart.Property(x => x.RowVersion).IsRowVersion();
        cart.HasIndex(x => x.CustomerId).IsUnique().HasDatabaseName("UQ_Carts_CustomerId");
        cart.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.CustomerId).HasConstraintName("FK_Carts_AspNetUsers_CustomerId");
    }
}

internal sealed class CartItemConfiguration : IEntityTypeConfiguration<CartItem>
{
    public void Configure(EntityTypeBuilder<CartItem> item)
    {
        item.ToTable("CartItems");
        item.HasKey(x => new { x.CartId, x.VariantId });
        item.Property(x => x.AddedAtUtc).DefaultUtcNow("CartItems", "AddedAtUtc");
        item.HasOne<Cart>().WithMany(x => x.Items).HasForeignKey(x => x.CartId).HasConstraintName("FK_CartItems_Carts_CartId");
        item.HasOne<ProductVariant>().WithMany().HasForeignKey(x => x.VariantId)
            .HasConstraintName("FK_CartItems_ProductVariants_VariantId");
        item.HasIndex(x => x.VariantId).HasDatabaseName("IX_CartItems_VariantId");
        item.Check("CK_CartItems_Quantity", "Quantity BETWEEN 1 AND 999");
        item.Check("CK_CartItems_UnitPriceSeen", "UnitPriceSeen > 0");
    }
}

internal sealed class CouponConfiguration : IEntityTypeConfiguration<Coupon>
{
    public void Configure(EntityTypeBuilder<Coupon> coupon)
    {
        coupon.ToTable("Coupons");
        coupon.Property(x => x.Code).HasMaxLength(32).UseCollation(MappingExtensions.CaseInsensitive);
        coupon.Property(x => x.Type).EnumText(10);
        coupon.Property(x => x.RedeemedCount).DefaultsTo(0, "DF_Coupons_RedeemedCount");
        coupon.Property(x => x.IsActive).DefaultsTo(true, "DF_Coupons_IsActive");
        coupon.Property(x => x.CreatedAtUtc).DefaultUtcNow("Coupons", "CreatedAtUtc");
        coupon.Property(x => x.RowVersion).IsRowVersion();
        coupon.HasIndex(x => x.Code).IsUnique().HasDatabaseName("UQ_Coupons_Code");
        coupon.Check("CK_Coupons_Type", "[Type] IN ('Percent', 'Fixed')");
        coupon.Check("CK_Coupons_Value", "([Type] = 'Percent' AND [Value] BETWEEN 1 AND 100) OR ([Type] = 'Fixed' AND [Value] > 0)");
        coupon.Check("CK_Coupons_MinSubtotal", "MinSubtotal IS NULL OR MinSubtotal >= 0");
        coupon.Check("CK_Coupons_UsageLimit", "UsageLimit IS NULL OR UsageLimit > 0");
        coupon.Check("CK_Coupons_RedeemedCount", "RedeemedCount >= 0 AND (UsageLimit IS NULL OR RedeemedCount <= UsageLimit)");
        coupon.Check("CK_Coupons_Period", "EndsAtUtc > StartsAtUtc");
    }
}

internal sealed class CouponRedemptionConfiguration : IEntityTypeConfiguration<CouponRedemption>
{
    public void Configure(EntityTypeBuilder<CouponRedemption> redemption)
    {
        redemption.ToTable("CouponRedemptions");
        redemption.Property(x => x.RedeemedAtUtc).DefaultUtcNow("CouponRedemptions", "RedeemedAtUtc");
        redemption.HasIndex(x => x.OrderId).IsUnique().HasDatabaseName("UQ_CouponRedemptions_OrderId");
        redemption.HasOne<Coupon>().WithMany().HasForeignKey(x => x.CouponId).HasConstraintName("FK_CouponRedemptions_Coupons_CouponId");
        redemption.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).HasConstraintName("FK_CouponRedemptions_Orders_OrderId");
        redemption.HasIndex(x => x.CouponId).HasDatabaseName("IX_CouponRedemptions_CouponId");
        redemption.Check("CK_CouponRedemptions_Discount", "DiscountAmount >= 0");
    }
}
