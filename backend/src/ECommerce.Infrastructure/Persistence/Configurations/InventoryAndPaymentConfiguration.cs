using ECommerce.Domain.Catalog;
using ECommerce.Domain.Inventory;
using ECommerce.Domain.Orders;
using ECommerce.Domain.Payments;
using ECommerce.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ECommerce.Infrastructure.Persistence.Configurations;

/// <summary>Kept apart from variants so that a sale does not invalidate an administrator's concurrency token.</summary>
internal sealed class InventoryItemConfiguration : IEntityTypeConfiguration<InventoryItem>
{
    public void Configure(EntityTypeBuilder<InventoryItem> item)
    {
        item.ToTable("InventoryItems");
        item.HasKey(x => x.VariantId);
        item.Property(x => x.VariantId).ValueGeneratedNever();
        item.Property(x => x.Quantity).DefaultsTo(0, "DF_InventoryItems_Quantity");
        item.Property(x => x.UpdatedAtUtc).DefaultUtcNow("InventoryItems", "UpdatedAtUtc");
        item.Property(x => x.RowVersion).IsRowVersion();
        item.HasOne<ProductVariant>().WithOne().HasForeignKey<InventoryItem>(x => x.VariantId)
            .HasConstraintName("FK_InventoryItems_ProductVariants_VariantId");
        item.HasIndex(x => x.Quantity).HasDatabaseName("IX_InventoryItems_Quantity");
        item.Check("CK_InventoryItems_Quantity", "Quantity >= 0");
    }
}

internal sealed class StockMovementConfiguration : IEntityTypeConfiguration<StockMovement>
{
    public void Configure(EntityTypeBuilder<StockMovement> movement)
    {
        movement.ToTable("StockMovements");
        movement.Property(x => x.Type).EnumText(16);
        movement.Property(x => x.Note).HasMaxLength(500);
        movement.Property(x => x.CreatedAtUtc).DefaultUtcNow("StockMovements", "CreatedAtUtc");
        movement.HasOne<ProductVariant>().WithMany().HasForeignKey(x => x.VariantId)
            .HasConstraintName("FK_StockMovements_ProductVariants_VariantId");
        movement.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).HasConstraintName("FK_StockMovements_Orders_OrderId");
        movement.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorUserId)
            .HasConstraintName("FK_StockMovements_AspNetUsers_ActorUserId");
        movement.HasIndex(x => new { x.VariantId, x.CreatedAtUtc }).IsDescending(false, true)
            .HasDatabaseName("IX_StockMovements_Variant_CreatedAt");
        // Stock is taken once and given back at most once per order line.
        movement.HasIndex(x => new { x.OrderId, x.VariantId, x.Type }).IsUnique()
            .HasFilter("[Type] IN ('OrderPlaced', 'OrderCancelled')").HasDatabaseName("UX_StockMovements_OncePerOrderLine");
        movement.HasIndex(x => x.ClientRequestId).IsUnique().HasFilter("ClientRequestId IS NOT NULL")
            .HasDatabaseName("UX_StockMovements_ClientRequestId");
        movement.Check("CK_StockMovements_Type", "[Type] IN ('Initial', 'Adjustment', 'OrderPlaced', 'OrderCancelled')");
        movement.Check("CK_StockMovements_Change", "QuantityChange <> 0 AND QuantityAfter >= 0");
        movement.Check("CK_StockMovements_Sign",
            "([Type] = 'OrderPlaced' AND QuantityChange < 0) OR ([Type] IN ('Initial', 'OrderCancelled') AND QuantityChange > 0) OR [Type] = 'Adjustment'");
        movement.Check("CK_StockMovements_OrderLink", "[Type] NOT IN ('OrderPlaced', 'OrderCancelled') OR OrderId IS NOT NULL");
        movement.Check("CK_StockMovements_AdjustmentNote",
            "[Type] <> 'Adjustment' OR (Note IS NOT NULL AND LEN(Note) > 0 AND ActorUserId IS NOT NULL AND ClientRequestId IS NOT NULL)");
    }
}

/// <summary>Sandbox only; no card data is stored anywhere.</summary>
internal sealed class PaymentAttemptConfiguration : IEntityTypeConfiguration<PaymentAttempt>
{
    public void Configure(EntityTypeBuilder<PaymentAttempt> attempt)
    {
        attempt.ToTable("PaymentAttempts");
        attempt.HasAlternateKey(x => new { x.Id, x.OrderId }).HasName("UQ_PaymentAttempts_Id_Order");
        attempt.Property(x => x.SessionReference).Ascii(40);
        attempt.Property(x => x.ProviderTransactionId).Ascii(64);
        attempt.Property(x => x.Currency).HasColumnType("char(3)").DefaultsTo("ILS", "DF_PaymentAttempts_Currency");
        attempt.Property(x => x.Status).EnumText(10).DefaultsTo(PaymentAttemptStatus.Initiated, "DF_PaymentAttempts_Status");
        attempt.Property(x => x.IsApplied).DefaultsTo(false, "DF_PaymentAttempts_IsApplied");
        attempt.Property(x => x.NeedsRefund).DefaultsTo(false, "DF_PaymentAttempts_NeedsRefund");
        attempt.Property(x => x.CreatedAtUtc).DefaultUtcNow("PaymentAttempts", "CreatedAtUtc");
        attempt.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).HasConstraintName("FK_PaymentAttempts_Orders_OrderId");

        attempt.HasIndex(x => x.OrderId, "IX_PaymentAttempts_OrderId");
        attempt.HasIndex(x => x.OrderId, "IX_PaymentAttempts_NeedsRefund").HasFilter("NeedsRefund = 1");
        attempt.HasIndex(x => x.SessionReference, "IX_PaymentAttempts_SessionReference");
        attempt.HasIndex(x => x.SessionReference, "UX_PaymentAttempts_Session").IsUnique().HasFilter("ClientRequestKey IS NOT NULL");
        attempt.HasIndex(x => new { x.OrderId, x.ClientRequestKey }, "UX_PaymentAttempts_ClientRequest")
            .IsUnique().HasFilter("ClientRequestKey IS NOT NULL");
        attempt.HasIndex(x => x.ProviderTransactionId, "UX_PaymentAttempts_ProviderTransaction")
            .IsUnique().HasFilter("ProviderTransactionId IS NOT NULL");
        // An order has at most one successful payment applied to it (BR-PAY-04).
        attempt.HasIndex(x => x.OrderId, "UX_PaymentAttempts_OneApplied").IsUnique().HasFilter("IsApplied = 1");

        attempt.Check("CK_PaymentAttempts_Status", "Status IN ('Initiated', 'Succeeded', 'Failed')");
        attempt.Check("CK_PaymentAttempts_Amount", "Amount > 0 AND Currency = 'ILS'");
        attempt.Check("CK_PaymentAttempts_Applied", "IsApplied = 0 OR Status = 'Succeeded'");
        attempt.Check("CK_PaymentAttempts_NeedsRefund", "NeedsRefund = 0 OR Status = 'Succeeded'");
        attempt.Check("CK_PaymentAttempts_Completed",
            "(Status = 'Initiated' AND CompletedAtUtc IS NULL) OR (Status <> 'Initiated' AND CompletedAtUtc IS NOT NULL)");
    }
}

internal sealed class PaymentNotificationConfiguration : IEntityTypeConfiguration<PaymentNotification>
{
    public void Configure(EntityTypeBuilder<PaymentNotification> notification)
    {
        notification.ToTable("PaymentNotifications");
        notification.Property(x => x.SessionReference).Ascii(40);
        notification.Property(x => x.ProviderTransactionId).Ascii(64);
        notification.Property(x => x.Outcome).EnumText(10);
        notification.Property(x => x.Currency).HasColumnType("char(3)");
        notification.Property(x => x.PayloadHash).HasColumnType("binary(32)");
        notification.Property(x => x.Result).EnumText(20);
        notification.Property(x => x.ReceivedAtUtc).DefaultUtcNow("PaymentNotifications", "ReceivedAtUtc");
        // Replay and duplicate protection.
        notification.HasIndex(x => x.EventId).IsUnique().HasDatabaseName("UQ_PaymentNotifications_EventId");
        notification.HasOne<PaymentAttempt>().WithMany().HasForeignKey(x => x.PaymentAttemptId)
            .HasPrincipalKey(x => x.Id).HasConstraintName("FK_PaymentNotifications_PaymentAttempts_AttemptId");
        notification.HasIndex(x => x.SessionReference).HasDatabaseName("IX_PaymentNotifications_SessionReference");
        notification.Check("CK_PaymentNotifications_Outcome", "Outcome IN ('Succeeded', 'Failed')");
        notification.Check("CK_PaymentNotifications_Result",
            "Result IN ('Applied', 'RefundFlagged', 'FailureRecorded', 'NoChange', 'AmountMismatch', 'UnknownSession')");
    }
}

internal sealed class RefundConfiguration : IEntityTypeConfiguration<Refund>
{
    public void Configure(EntityTypeBuilder<Refund> refund)
    {
        refund.ToTable("Refunds");
        refund.Property(x => x.Note).HasMaxLength(500);
        refund.Property(x => x.RecordedAtUtc).DefaultUtcNow("Refunds", "RecordedAtUtc");
        // A charge is refunded at most once.
        refund.HasIndex(x => x.PaymentAttemptId).IsUnique().HasDatabaseName("UQ_Refunds_PaymentAttemptId");
        refund.HasOne<PaymentAttempt>().WithMany().HasForeignKey(x => new { x.PaymentAttemptId, x.OrderId })
            .HasPrincipalKey(x => new { x.Id, x.OrderId }).HasConstraintName("FK_Refunds_PaymentAttempts");
        refund.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).HasConstraintName("FK_Refunds_Orders_OrderId");
        refund.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.RecordedByUserId)
            .HasConstraintName("FK_Refunds_AspNetUsers_RecordedByUserId");
        refund.HasIndex(x => x.OrderId).HasDatabaseName("IX_Refunds_OrderId");
        refund.HasIndex(x => x.RecordedAtUtc).IncludeProperties(x => new { x.Amount, x.PaymentAttemptId })
            .HasDatabaseName("IX_Refunds_RecordedAtUtc");
        refund.Check("CK_Refunds_Amount", "Amount > 0");
        refund.Check("CK_Refunds_Note", "LEN(Note) > 0");
    }
}
