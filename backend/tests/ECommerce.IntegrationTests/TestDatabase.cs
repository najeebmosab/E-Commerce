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

        await using var db = CreateContext();
        await db.Database.EnsureDeletedAsync();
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
