using ECommerce.Application.Common;
using ECommerce.Application.Features.Administration;
using ECommerce.Domain.Settings;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Administration;

/// <summary>
/// Reads and replaces the single settings row (BR-SET-01, BR-SET-02). Nothing is cached, so a change is used by
/// the next request. Orders and invoices already made keep the values they were made with.
/// </summary>
internal sealed class StoreSettingsService(AppDbContext db, AuditTrail audit, TimeProvider time) : IStoreSettingsService
{
    public async Task<StoreSettingsView> GetAsync(CancellationToken cancellationToken) =>
        ToView(await db.StoreSettings.AsNoTracking().SingleAsync(cancellationToken));

    public Task<Result<StoreSettingsView>> UpdateAsync(StoreSettingsInput input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<StoreSettingsView>(async () =>
        {
            var problems = Check(input);
            var settings = await db.StoreSettings.SingleAsync(cancellationToken);
            if (!CatalogSupport.ExpectVersion(db, settings, input.RowVersion, problems) || problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            var before = ToView(settings);
            settings.StoreName = input.StoreName!.Trim();
            settings.ContactEmail = input.ContactEmail!.Trim();
            settings.ContactPhone = input.ContactPhone!.Trim();
            settings.Address = input.Address!.Trim();
            settings.LowStockThreshold = input.LowStockThreshold!.Value;
            settings.DeliveryFee = input.DeliveryFee!.Value;
            settings.FreeDeliveryThreshold = input.FreeDeliveryThreshold;
            settings.TaxRate = input.TaxRate!.Value;
            settings.NotifyOrderConfirmed = input.NotifyOrderConfirmed!.Value;
            settings.NotifyOrderShipped = input.NotifyOrderShipped!.Value;
            settings.NotifyOrderDelivered = input.NotifyOrderDelivered!.Value;
            settings.NotifyOrderCancelled = input.NotifyOrderCancelled!.Value;
            settings.UpdatedAtUtc = time.GetUtcNow().UtcDateTime;
            // Written even when nothing changed, so that the version the caller saw is always checked.
            db.Entry(settings).Property(s => s.UpdatedAtUtc).IsModified = true;

            var changes = Changes(before, ToView(settings));
            if (changes.Count > 0)
            {
                audit.Add("settings.updated", "StoreSettings", StoreSettings.SingletonId.ToString(), new { changes });
            }

            await db.SaveChangesAsync(cancellationToken);
            return ToView(settings);
        }, cancellationToken);

    private static List<FieldProblem> Check(StoreSettingsInput input)
    {
        var problems = new List<FieldProblem>();
        void Text(string field, string? value, int max)
        {
            var text = value?.Trim() ?? "";
            if (text.Length == 0)
            {
                problems.Add(new FieldProblem(field, "required"));
            }
            else if (text.Length > max)
            {
                problems.Add(new FieldProblem(field, "too_long"));
            }
        }

        Text("storeName", input.StoreName, 100);
        Text("contactEmail", input.ContactEmail, 256);
        Text("contactPhone", input.ContactPhone, 30);
        Text("address", input.Address, 300);
        if (input.ContactEmail?.Trim() is { Length: > 0 } email && !System.Text.RegularExpressions.Regex.IsMatch(
                email, @"^[^@\s\p{C}]+@[^@\s\p{C}]+\.[^@\s\p{C}]+$"))
        {
            problems.Add(new FieldProblem("contactEmail", "invalid_format"));
        }

        // The database refuses what is outside these ranges, so they are also judged here, in decimals.
        foreach (var (field, value, max) in new[]
        {
            ("deliveryFee", input.DeliveryFee, 100_000m), ("freeDeliveryThreshold", input.FreeDeliveryThreshold, 100_000_000m),
            ("taxRate", input.TaxRate, 100m),
        })
        {
            if (value is { } amount)
            {
                if (amount < 0 || amount > max)
                {
                    problems.Add(new FieldProblem(field, "out_of_range"));
                }
                else if (decimal.Round(amount, 2) != amount)
                {
                    problems.Add(new FieldProblem(field, "invalid_format"));
                }
            }
        }

        return problems;
    }

    private static StoreSettingsView ToView(StoreSettings s) => new(
        s.StoreName, s.ContactEmail, s.ContactPhone, s.Address, s.LowStockThreshold, s.DeliveryFee,
        s.FreeDeliveryThreshold, s.TaxRate, s.NotifyOrderConfirmed, s.NotifyOrderShipped, s.NotifyOrderDelivered,
        s.NotifyOrderCancelled, CatalogSupport.Version(s.RowVersion));

    /// <summary>The names of the fields that changed, with the old and the new value. All settings are public store data.</summary>
    private static Dictionary<string, object?> Changes(StoreSettingsView before, StoreSettingsView after)
    {
        var changes = new Dictionary<string, object?>();
        void Compare<T>(string name, T was, T now)
        {
            if (!EqualityComparer<T>.Default.Equals(was, now))
            {
                changes[name] = new { from = was, to = now };
            }
        }

        Compare("storeName", before.StoreName, after.StoreName);
        Compare("contactEmail", before.ContactEmail, after.ContactEmail);
        Compare("contactPhone", before.ContactPhone, after.ContactPhone);
        Compare("address", before.Address, after.Address);
        Compare("lowStockThreshold", before.LowStockThreshold, after.LowStockThreshold);
        Compare("deliveryFee", before.DeliveryFee, after.DeliveryFee);
        Compare("freeDeliveryThreshold", before.FreeDeliveryThreshold, after.FreeDeliveryThreshold);
        Compare("taxRate", before.TaxRate, after.TaxRate);
        Compare("notifyOrderConfirmed", before.NotifyOrderConfirmed, after.NotifyOrderConfirmed);
        Compare("notifyOrderShipped", before.NotifyOrderShipped, after.NotifyOrderShipped);
        Compare("notifyOrderDelivered", before.NotifyOrderDelivered, after.NotifyOrderDelivered);
        Compare("notifyOrderCancelled", before.NotifyOrderCancelled, after.NotifyOrderCancelled);
        return changes;
    }
}
