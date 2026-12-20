using ECommerce.Domain.Catalog;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ECommerce.Infrastructure.Persistence.Configurations;

internal sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> order)
    {
        order.ToTable("Orders");
        order.Property(x => x.OrderNumber).Ascii(20);
        order.Property(x => x.Status).EnumText(16);
        order.Property(x => x.PaymentStatus).EnumText(16);
        order.Property(x => x.PaymentMethod).EnumText(16);
        order.Property(x => x.LanguageCode).LanguageCode();
        order.Property(x => x.RequestHash).HasColumnType("binary(32)");
        order.Property(x => x.TaxRate).HasPrecision(5, 2);
        order.Property(x => x.Currency).HasColumnType("char(3)").DefaultsTo("ILS", "DF_Orders_Currency");
        order.Property(x => x.CouponCode).HasMaxLength(32);
        order.Property(x => x.ShipRecipientName).HasMaxLength(100);
        order.Property(x => x.ShipPhone).HasMaxLength(30);
        order.Property(x => x.ShipCity).HasMaxLength(80);
        order.Property(x => x.ShipStreet).HasMaxLength(120);
        order.Property(x => x.ShipBuilding).HasMaxLength(40);
        order.Property(x => x.ShipPostalCode).HasMaxLength(20);
        order.Property(x => x.ShipNotes).HasMaxLength(300);
        order.Property(x => x.CustomerName).HasMaxLength(100);
        order.Property(x => x.CustomerEmail).HasMaxLength(256);
        order.Property(x => x.SellerName).HasMaxLength(100);
        order.Property(x => x.SellerEmail).HasMaxLength(256);
        order.Property(x => x.SellerPhone).HasMaxLength(30);
        order.Property(x => x.SellerAddress).HasMaxLength(300);
        order.Property(x => x.PlacedAtUtc).DefaultUtcNow("Orders", "PlacedAtUtc");
        order.Property(x => x.RowVersion).IsRowVersion();
        order.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.CustomerId).HasConstraintName("FK_Orders_AspNetUsers_CustomerId");

        order.HasIndex(x => x.OrderNumber).IsUnique().HasDatabaseName("UQ_Orders_OrderNumber");
        // One order per checkout attempt (BR-CHK-05).
        order.HasIndex(x => new { x.CustomerId, x.IdempotencyKey }).IsUnique().HasDatabaseName("UQ_Orders_Customer_IdempotencyKey");
        // Order lists sort by (PlacedAtUtc DESC, Id DESC); the index carries the same tie-breaker so a page is read straight off it (round 4).
        order.HasIndex(x => new { x.CustomerId, x.PlacedAtUtc, x.Id }, "IX_Orders_CustomerId_PlacedAt").IsDescending(false, true, true);
        order.HasIndex(x => new { x.PlacedAtUtc, x.Id }, "IX_Orders_PlacedAt").IsDescending(true, true);
        order.HasIndex(x => new { x.Status, x.PlacedAtUtc, x.Id }, "IX_Orders_Status_PlacedAt").IsDescending(false, true, true);
        order.HasIndex(x => x.PaymentExpiresAtUtc, "IX_Orders_PendingExpiry").HasFilter("Status = 'PendingPayment'");
        order.HasIndex(x => new { x.PaymentStatus, x.PlacedAtUtc, x.Id }, "IX_Orders_PaymentStatus_PlacedAt").IsDescending(false, true, true);
        // Revenue is reported by collection time (DEC-049).
        order.HasIndex(x => x.PaidAtUtc, "IX_Orders_Collected")
            .IncludeProperties(x => new { x.GrandTotal, x.PaymentMethod }).HasFilter("PaidAtUtc IS NOT NULL");
        order.HasIndex(x => x.Status, "IX_Orders_PaidStatus").HasFilter("PaymentStatus = 'Paid'");

        order.Check("CK_Orders_Status", "Status IN ('PendingPayment', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'DeliveryFailed', 'Cancelled')");
        order.Check("CK_Orders_PaymentStatus", "PaymentStatus IN ('Pending', 'Paid', 'Voided', 'RefundRequired', 'Refunded')");
        order.Check("CK_Orders_PaymentMethod", "PaymentMethod IN ('CashOnDelivery', 'Electronic')");
        order.Check("CK_Orders_Language", "LanguageCode IN ('en', 'ar', 'he')");
        order.Check("CK_Orders_Currency", "Currency = 'ILS'");
        order.Check("CK_Orders_Amounts", "Subtotal > 0 AND DiscountAmount >= 0 AND DiscountAmount <= Subtotal AND DeliveryFee >= 0");
        order.Check("CK_Orders_GrandTotal", "GrandTotal = Subtotal - DiscountAmount + DeliveryFee");
        order.Check("CK_Orders_Tax", "TaxRate >= 0 AND TaxRate <= 100 AND TaxAmount >= 0 AND TaxAmount <= GrandTotal");
        // Only these order and payment combinations can exist. See STATE_MACHINES.md.
        order.Check("CK_Orders_StatusCombination",
            "(Status = 'PendingPayment' AND PaymentStatus = 'Pending' AND PaymentMethod = 'Electronic' AND GrandTotal > 0)"
            + " OR (Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus IN ('Pending', 'Paid'))"
            + " OR (Status = 'Delivered' AND PaymentStatus = 'Paid')"
            + " OR (Status IN ('Cancelled', 'DeliveryFailed') AND PaymentStatus IN ('Voided', 'RefundRequired', 'Refunded'))");
        order.Check("CK_Orders_ElectronicIsPaid",
            "NOT (PaymentMethod = 'Electronic' AND Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus <> 'Paid')");
        order.Check("CK_Orders_CodPaidOnDelivery",
            "NOT (PaymentMethod = 'CashOnDelivery' AND Status IN ('Confirmed', 'Processing', 'Shipped') AND PaymentStatus = 'Paid' AND GrandTotal > 0)");
        // A zero total is settled at placement and can only be Paid or Voided (BR-PRC-02, BR-ORD-04).
        order.Check("CK_Orders_ZeroTotal", "GrandTotal > 0 OR PaymentStatus IN ('Paid', 'Voided')");
        order.Check("CK_Orders_PaidHasTime", "PaymentStatus <> 'Paid' OR PaidAtUtc IS NOT NULL");
        order.Check("CK_Orders_PendingHasDeadline", "Status <> 'PendingPayment' OR PaymentExpiresAtUtc IS NOT NULL");
        order.Check("CK_Orders_StockRestored",
            "(Status = 'Cancelled' AND StockRestoredAtUtc IS NOT NULL) OR (Status <> 'Cancelled' AND StockRestoredAtUtc IS NULL)");
    }
}

internal sealed class OrderItemConfiguration : IEntityTypeConfiguration<OrderItem>
{
    public void Configure(EntityTypeBuilder<OrderItem> item)
    {
        item.ToTable("OrderItems");
        item.Property(x => x.Sku).HasMaxLength(64);
        item.Property(x => x.ProductNameEn).HasMaxLength(150);
        item.Property(x => x.ProductNameAr).HasMaxLength(150);
        item.Property(x => x.ProductNameHe).HasMaxLength(150);
        item.Property(x => x.OptionsEn).HasMaxLength(120);
        item.Property(x => x.OptionsAr).HasMaxLength(120);
        item.Property(x => x.OptionsHe).HasMaxLength(120);
        item.Property(x => x.ImageStorageKey).Ascii(100);
        item.HasIndex(x => new { x.OrderId, x.VariantId }).IsUnique().HasDatabaseName("UQ_OrderItems_Order_Variant");
        item.HasOne<Order>().WithMany(x => x.Items).HasForeignKey(x => x.OrderId).HasConstraintName("FK_OrderItems_Orders_OrderId");
        item.HasOne<ProductVariant>().WithMany().HasForeignKey(x => x.VariantId)
            .HasConstraintName("FK_OrderItems_ProductVariants_VariantId");
        item.HasOne<Product>().WithMany().HasForeignKey(x => x.ProductId).HasConstraintName("FK_OrderItems_Products_ProductId");
        item.HasIndex(x => x.VariantId).HasDatabaseName("IX_OrderItems_VariantId");
        item.HasIndex(x => x.ProductId).IncludeProperties(x => new { x.OrderId, x.Quantity }).HasDatabaseName("IX_OrderItems_ProductId");
        item.Check("CK_OrderItems_Quantity", "Quantity BETWEEN 1 AND 999");
        item.Check("CK_OrderItems_UnitPrice", "UnitPrice > 0");
        item.Check("CK_OrderItems_LineTotal", "LineTotal = UnitPrice * Quantity");
    }
}

internal sealed class OrderStatusHistoryConfiguration : IEntityTypeConfiguration<OrderStatusHistory>
{
    public void Configure(EntityTypeBuilder<OrderStatusHistory> history)
    {
        history.ToTable("OrderStatusHistory");
        history.Property(x => x.FromStatus).HasConversion<string>().HasMaxLength(16).IsUnicode(false);
        history.Property(x => x.ToStatus).EnumText(16);
        history.Property(x => x.PaymentStatusAfter).EnumText(16);
        history.Property(x => x.ActorType).EnumText(10);
        history.Property(x => x.Reason).HasMaxLength(500);
        history.Property(x => x.CreatedAtUtc).DefaultUtcNow("OrderStatusHistory", "CreatedAtUtc");
        history.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).HasConstraintName("FK_OrderStatusHistory_Orders_OrderId");
        history.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorUserId)
            .HasConstraintName("FK_OrderStatusHistory_AspNetUsers_ActorUserId");
        history.HasIndex(x => new { x.OrderId, x.CreatedAtUtc }).HasDatabaseName("IX_OrderStatusHistory_OrderId");
        history.Check("CK_OrderStatusHistory_Actor",
            "(ActorType = 'System' AND ActorUserId IS NULL) OR (ActorType IN ('Customer', 'Admin') AND ActorUserId IS NOT NULL)");
        history.Check("CK_OrderStatusHistory_FailureReason", "ToStatus <> 'DeliveryFailed' OR (Reason IS NOT NULL AND LEN(Reason) > 0)");
    }
}

internal sealed class InvoiceConfiguration : IEntityTypeConfiguration<Invoice>
{
    public void Configure(EntityTypeBuilder<Invoice> invoice)
    {
        invoice.ToTable("Invoices");
        invoice.Property(x => x.InvoiceNumber).Ascii(20);
        invoice.Property(x => x.IssuedAtUtc).DefaultUtcNow("Invoices", "IssuedAtUtc");
        invoice.HasIndex(x => x.OrderId).IsUnique().HasDatabaseName("UQ_Invoices_OrderId");
        invoice.HasIndex(x => x.InvoiceNumber).IsUnique().HasDatabaseName("UQ_Invoices_InvoiceNumber");
        invoice.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).HasConstraintName("FK_Invoices_Orders_OrderId");
    }
}
