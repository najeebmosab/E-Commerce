using ECommerce.Domain.Settings;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.IntegrationTests;

public class DatabaseSchemaTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Migrations_create_the_38_tables_and_leave_nothing_pending()
    {
        await using var db = database.CreateContext();

        var tables = await db.Database
            .SqlQuery<int>($"SELECT COUNT(*) AS [Value] FROM sys.tables WHERE name <> '__EFMigrationsHistory'")
            .ToListAsync(Token);

        Assert.Equal(38, tables.Single());
        Assert.Empty(await db.Database.GetPendingMigrationsAsync(Token));
        Assert.False(db.Database.HasPendingModelChanges());
    }

    [Fact]
    public async Task Database_uses_read_committed_snapshot_and_compatibility_level_160()
    {
        await using var db = database.CreateContext();

        var snapshot = await db.Database
            .SqlQuery<bool>($"SELECT is_read_committed_snapshot_on AS [Value] FROM sys.databases WHERE database_id = DB_ID()")
            .ToListAsync(Token);
        var level = await db.Database
            .SqlQuery<byte>($"SELECT compatibility_level AS [Value] FROM sys.databases WHERE database_id = DB_ID()")
            .ToListAsync(Token);

        Assert.True(snapshot.Single());
        Assert.Equal(160, level.Single());
    }

    [Fact]
    public async Task Reference_data_is_seeded_once()
    {
        await using var db = database.CreateContext();

        var insertedAgain = await new ReferenceDataSeeder(db).SeedAsync(Token);

        Assert.Equal(0, insertedAgain);
        Assert.Equal(["Admin", "Customer"], await db.Roles.Select(r => r.Name).Order().ToListAsync(Token));
        Assert.Equal(18m, (await db.StoreSettings.AsNoTracking().SingleAsync(Token)).TaxRate);
    }

    // A database default must not silently replace a deliberate false or zero.
    [Fact]
    public async Task False_and_zero_are_stored_even_where_the_column_has_another_default()
    {
        await using var db = database.CreateContext();
        var strategy = db.Database.CreateExecutionStrategy();

        await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(Token);
            var settings = await db.StoreSettings.SingleAsync(Token);
            db.StoreSettings.Remove(settings);
            await db.SaveChangesAsync(Token);

            db.StoreSettings.Add(new StoreSettings
            {
                StoreName = "Test",
                ContactEmail = "test@example.com",
                ContactPhone = "0",
                Address = "Test",
                LowStockThreshold = 0,
                TaxRate = 0m,
                NotifyOrderShipped = false,
            });
            await db.SaveChangesAsync(Token);

            var stored = await db.StoreSettings.AsNoTracking().SingleAsync(Token);
            Assert.Equal(0, stored.LowStockThreshold);
            Assert.Equal(0m, stored.TaxRate);
            Assert.False(stored.NotifyOrderShipped);
            Assert.True(stored.NotifyOrderConfirmed);
            Assert.Equal(DateTimeKind.Utc, stored.UpdatedAtUtc.Kind);
            // Leaving the transaction without committing restores the seeded row.
        });
    }
}
