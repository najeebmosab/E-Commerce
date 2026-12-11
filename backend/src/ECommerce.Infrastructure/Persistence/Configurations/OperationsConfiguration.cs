using ECommerce.Domain.Auditing;
using ECommerce.Domain.Notifications;
using ECommerce.Domain.Orders;
using ECommerce.Domain.Settings;
using ECommerce.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ECommerce.Infrastructure.Persistence.Configurations;

internal sealed class EmailOutboxConfiguration : IEntityTypeConfiguration<EmailOutboxMessage>
{
    public void Configure(EntityTypeBuilder<EmailOutboxMessage> message)
    {
        message.ToTable("EmailOutbox");
        message.Property(x => x.Type).EnumText(20);
        message.Property(x => x.RecipientEmail).HasMaxLength(256);
        message.Property(x => x.LanguageCode).LanguageCode();
        message.Property(x => x.Status).EnumText(10).DefaultsTo(EmailStatus.Pending, "DF_EmailOutbox_Status");
        message.Property(x => x.AttemptCount).DefaultsTo(0, "DF_EmailOutbox_AttemptCount");
        message.Property(x => x.NextAttemptAtUtc).DefaultUtcNow("EmailOutbox", "NextAttemptAtUtc");
        message.Property(x => x.CreatedAtUtc).DefaultUtcNow("EmailOutbox", "CreatedAtUtc");
        message.Property(x => x.LastError).HasMaxLength(500);
        // One message per order event.
        message.HasIndex(x => new { x.OrderId, x.Type }).IsUnique().HasDatabaseName("UQ_EmailOutbox_Order_Type");
        message.HasOne<Order>().WithMany().HasForeignKey(x => x.OrderId).HasConstraintName("FK_EmailOutbox_Orders_OrderId");
        message.HasIndex(x => x.NextAttemptAtUtc).HasFilter("Status = 'Pending'").HasDatabaseName("IX_EmailOutbox_Pending");
        message.Check("CK_EmailOutbox_Type", "[Type] IN ('OrderConfirmed', 'OrderShipped', 'OrderDelivered', 'OrderCancelled')");
        message.Check("CK_EmailOutbox_Status", "Status IN ('Pending', 'Sent', 'Failed')");
        message.Check("CK_EmailOutbox_Language", "LanguageCode IN ('en', 'ar', 'he')");
    }
}

internal sealed class StoreSettingsConfiguration : IEntityTypeConfiguration<StoreSettings>
{
    public void Configure(EntityTypeBuilder<StoreSettings> settings)
    {
        settings.ToTable("StoreSettings");
        settings.Property(x => x.Id).ValueGeneratedNever();
        settings.Property(x => x.StoreName).HasMaxLength(100);
        settings.Property(x => x.ContactEmail).HasMaxLength(256);
        settings.Property(x => x.ContactPhone).HasMaxLength(30);
        settings.Property(x => x.Address).HasMaxLength(300);
        settings.Property(x => x.LowStockThreshold).DefaultsTo(5, "DF_StoreSettings_LowStockThreshold");
        settings.Property(x => x.TaxRate).HasPrecision(5, 2).DefaultsTo(18m, "DF_StoreSettings_TaxRate");
        settings.Property(x => x.NotifyOrderConfirmed).DefaultsTo(true, "DF_StoreSettings_NotifyOrderConfirmed");
        settings.Property(x => x.NotifyOrderShipped).DefaultsTo(true, "DF_StoreSettings_NotifyOrderShipped");
        settings.Property(x => x.NotifyOrderDelivered).DefaultsTo(true, "DF_StoreSettings_NotifyOrderDelivered");
        settings.Property(x => x.NotifyOrderCancelled).DefaultsTo(true, "DF_StoreSettings_NotifyOrderCancelled");
        settings.Property(x => x.UpdatedAtUtc).DefaultUtcNow("StoreSettings", "UpdatedAtUtc");
        settings.Property(x => x.RowVersion).IsRowVersion();
        settings.Check("CK_StoreSettings_SingleRow", "Id = 1");
        settings.Check("CK_StoreSettings_Threshold", "LowStockThreshold >= 0");
        settings.Check("CK_StoreSettings_Delivery", "DeliveryFee >= 0 AND (FreeDeliveryThreshold IS NULL OR FreeDeliveryThreshold >= 0)");
        settings.Check("CK_StoreSettings_TaxRate", "TaxRate >= 0 AND TaxRate <= 100");
    }
}

internal sealed class AuditLogEntryConfiguration : IEntityTypeConfiguration<AuditLogEntry>
{
    public void Configure(EntityTypeBuilder<AuditLogEntry> entry)
    {
        entry.ToTable("AuditLogEntries");
        entry.Property(x => x.ActorType).EnumText(10);
        entry.Property(x => x.Action).Ascii(48);
        entry.Property(x => x.TargetType).Ascii(32);
        entry.Property(x => x.TargetId).Ascii(64);
        entry.Property(x => x.DetailsJson).HasMaxLength(2000);
        entry.Property(x => x.CorrelationId).Ascii(64);
        entry.Property(x => x.CreatedAtUtc).DefaultUtcNow("AuditLogEntries", "CreatedAtUtc");
        entry.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorUserId)
            .HasConstraintName("FK_AuditLogEntries_AspNetUsers_ActorUserId");
        entry.HasIndex(x => x.CreatedAtUtc).IsDescending().HasDatabaseName("IX_AuditLogEntries_CreatedAt");
        entry.HasIndex(x => new { x.TargetType, x.TargetId }).HasDatabaseName("IX_AuditLogEntries_Target");
        entry.Check("CK_AuditLogEntries_Actor", "ActorType IN ('Admin', 'Customer', 'System', 'Anonymous')");
        entry.Check("CK_AuditLogEntries_Json", "DetailsJson IS NULL OR ISJSON(DetailsJson) = 1");
    }
}
