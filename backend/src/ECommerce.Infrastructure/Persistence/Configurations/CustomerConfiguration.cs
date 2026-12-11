using ECommerce.Domain.Customers;
using ECommerce.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ECommerce.Infrastructure.Persistence.Configurations;

internal sealed class CustomerAddressConfiguration : IEntityTypeConfiguration<CustomerAddress>
{
    public void Configure(EntityTypeBuilder<CustomerAddress> address)
    {
        address.ToTable("CustomerAddresses");
        address.Property(x => x.Label).HasMaxLength(40);
        address.Property(x => x.RecipientName).HasMaxLength(100);
        address.Property(x => x.Phone).HasMaxLength(30);
        address.Property(x => x.City).HasMaxLength(80);
        address.Property(x => x.Street).HasMaxLength(120);
        address.Property(x => x.Building).HasMaxLength(40);
        address.Property(x => x.PostalCode).HasMaxLength(20);
        address.Property(x => x.Notes).HasMaxLength(300);
        address.Property(x => x.IsDefault).DefaultsTo(false, "DF_CustomerAddresses_IsDefault");
        address.Property(x => x.CreatedAtUtc).DefaultUtcNow("CustomerAddresses", "CreatedAtUtc");
        address.Property(x => x.UpdatedAtUtc).DefaultUtcNow("CustomerAddresses", "UpdatedAtUtc");
        address.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).HasConstraintName("FK_CustomerAddresses_AspNetUsers_UserId");
        address.HasIndex(x => x.UserId, "IX_CustomerAddresses_UserId");
        address.HasIndex(x => x.UserId, "UX_CustomerAddresses_OneDefault").IsUnique().HasFilter("IsDefault = 1");
    }
}
