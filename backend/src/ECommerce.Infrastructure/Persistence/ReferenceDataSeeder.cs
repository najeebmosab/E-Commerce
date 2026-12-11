using ECommerce.Domain.Settings;
using ECommerce.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Persistence;

/// <summary>Reference data every environment needs. Safe to run repeatedly; never overwrites existing rows.</summary>
public sealed class ReferenceDataSeeder(AppDbContext db)
{
    /// <returns>The number of rows inserted.</returns>
    public async Task<int> SeedAsync(CancellationToken cancellationToken)
    {
        var existingRoles = await db.Roles.Select(r => r.Name!).ToListAsync(cancellationToken);
        foreach (var name in new[] { RoleNames.Admin, RoleNames.Customer }.Except(existingRoles))
        {
            db.Roles.Add(new IdentityRole<Guid>
            {
                Id = Guid.CreateVersion7(),
                Name = name,
                NormalizedName = name.ToUpperInvariant(),
                ConcurrencyStamp = Guid.NewGuid().ToString(),
            });
        }

        if (!await db.StoreSettings.AnyAsync(cancellationToken))
        {
            // Placeholder store details; an administrator edits them in Stage 08.
            db.StoreSettings.Add(new StoreSettings
            {
                StoreName = "Tessel",
                ContactEmail = "hello@tessel.example",
                ContactPhone = "+972 4 555 0142",
                Address = "12 HaNamal Street, Haifa",
                DeliveryFee = 30m,
                FreeDeliveryThreshold = 300m,
            });
        }

        return await db.SaveChangesAsync(cancellationToken);
    }
}
