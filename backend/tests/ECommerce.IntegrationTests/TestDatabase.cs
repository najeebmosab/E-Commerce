using ECommerce.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

[assembly: AssemblyFixture(typeof(ECommerce.IntegrationTests.TestDatabase))]

namespace ECommerce.IntegrationTests;

/// <summary>
/// A throwaway database, built from the real migrations and dropped afterwards.
/// It can only ever create or drop a database whose name starts with <see cref="Prefix"/>.
/// </summary>
public sealed class TestDatabase : IAsyncLifetime
{
    private const string Prefix = "ECommerce_Test_";
    private const string ServerVariable = "ECOMMERCE_TEST_SQLSERVER";

    private readonly string _name = Prefix + Guid.NewGuid().ToString("N")[..12];

    public string ConnectionString { get; private set; } = "";

    public async ValueTask InitializeAsync()
    {
        var server = Environment.GetEnvironmentVariable(ServerVariable)
            ?? "Server=localhost;Integrated Security=True;Encrypt=True;TrustServerCertificate=True";
        ConnectionString = new SqlConnectionStringBuilder(server) { InitialCatalog = _name }.ConnectionString;

        await using var db = CreateContext();
        await db.Database.MigrateAsync();
        await new ReferenceDataSeeder(db).SeedAsync(CancellationToken.None);
    }

    public AppDbContext CreateContext()
    {
        Guard();
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(ConnectionString, sql => sql.UseCompatibilityLevel(160))
            .Options;
        return new AppDbContext(options);
    }

    public async ValueTask DisposeAsync()
    {
        if (ConnectionString.Length == 0)
        {
            return;
        }

        try
        {
            await ReconcileAsync();
        }
        catch (Exception exception) when (Environment.GetEnvironmentVariable("ECOMMERCE_TEST_RECONCILE") is { Length: > 0 } path)
        {
            // A diagnostic only: it must never fail a test run, so it says what went wrong and moves on.
            await File.AppendAllTextAsync(path + ".error", exception.GetType().Name + ": " + exception.Message + Environment.NewLine);
        }

        await using var db = CreateContext();
        await db.Database.EnsureDeletedAsync();
    }

    /// <summary>
    /// With ECOMMERCE_TEST_RECONCILE set to a file name, the read-only reconciliation script of tools/reconciliation is run
    /// over everything the whole suite wrote, just before the database is dropped, and its result is written to that file.
    /// </summary>
    private async Task ReconcileAsync()
    {
        var output = Environment.GetEnvironmentVariable("ECOMMERCE_TEST_RECONCILE");
        if (string.IsNullOrEmpty(output))
        {
            return;
        }

        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "tools", "reconciliation", "reconcile-orders.sql")))
        {
            directory = directory.Parent;
        }

        var lines = new List<string>();
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = await File.ReadAllTextAsync(Path.Combine(directory!.FullName, "tools", "reconciliation", "reconcile-orders.sql"));
        command.CommandTimeout = 120;
        await using var reader = await command.ExecuteReaderAsync();
        // The script ends with the rule table; since Stage 08 a table of all-time figures comes before it.
        while (reader.FieldCount != 3 || reader.GetName(0) != "RuleName")
        {
            if (!await reader.NextResultAsync())
            {
                throw new InvalidOperationException("The reconciliation script returned no rule table.");
            }
        }

        while (await reader.ReadAsync())
        {
            lines.Add($"{reader.GetString(0)}\t{reader.GetInt32(1)}\t{reader.GetString(2)}");
        }

        await reader.CloseAsync();
        command.CommandText = "SELECT (SELECT COUNT(*) FROM Orders), (SELECT COUNT(*) FROM PaymentAttempts), (SELECT COUNT(*) FROM CouponRedemptions), (SELECT COUNT(*) FROM StockMovements), (SELECT COUNT(*) FROM Refunds)";
        await using var counts = await command.ExecuteReaderAsync();
        await counts.ReadAsync();
        lines.Add($"rows\torders={counts.GetInt32(0)} attempts={counts.GetInt32(1)} redemptions={counts.GetInt32(2)} stockMovements={counts.GetInt32(3)} refunds={counts.GetInt32(4)}");
        await counts.CloseAsync();
        command.CommandText = "SELECT 'R2 variant ' + CAST(i.VariantId AS varchar(12)) + ' stock ' + CAST(i.Quantity AS varchar(12)) + ' latest movement says ' + CAST(l.QuantityAfter AS varchar(12)) + ' (' + CAST(l.Type AS varchar(30)) + ', note ' + ISNULL(l.Note, '-') COLLATE DATABASE_DEFAULT + ')' FROM InventoryItems i CROSS APPLY (SELECT TOP (1) m.QuantityAfter, m.Type, m.Note FROM StockMovements m WHERE m.VariantId = i.VariantId ORDER BY m.Id DESC) l WHERE l.QuantityAfter <> i.Quantity UNION ALL SELECT 'R5 coupon ' + c.Code COLLATE DATABASE_DEFAULT + ' counter ' + CAST(c.RedeemedCount AS varchar(12)) + ' live redemptions ' + CAST((SELECT COUNT(*) FROM CouponRedemptions r WHERE r.CouponId = c.Id AND r.ReleasedAtUtc IS NULL) AS varchar(12)) FROM Coupons c WHERE c.RedeemedCount <> (SELECT COUNT(*) FROM CouponRedemptions r WHERE r.CouponId = c.Id AND r.ReleasedAtUtc IS NULL)";
        await using var detail = await command.ExecuteReaderAsync();
        while (await detail.ReadAsync())
        {
            lines.Add(detail.GetString(0));
        }

        // One block per test database, appended: a test run uses a database per test class.
        lines.Insert(0, "# " + new SqlConnectionStringBuilder(ConnectionString).InitialCatalog);
        await File.AppendAllLinesAsync(output, lines);
    }

    private void Guard()
    {
        var database = new SqlConnectionStringBuilder(ConnectionString).InitialCatalog;
        if (!database.StartsWith(Prefix, StringComparison.Ordinal))
        {
            throw new InvalidOperationException($"Tests refuse to touch the database '{database}'.");
        }
    }
}
