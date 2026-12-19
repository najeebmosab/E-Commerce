using System.Net;
using System.Security.Cryptography;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>
/// SEC-23 (docs/security/SECURITY_ARCHITECTURE.md, "Database access"): a runtime user with read and write rights on the
/// application tables, `UPDATE` and `DELETE` denied on the four append-only tables, and no schema rights. It is created in the
/// throwaway test database only; `ECommerce_Dev` is never involved.
/// </summary>
public class RuntimePrivilegeTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static readonly string[] AppendOnly = ["AuditLogEntries", "StockMovements", "OrderStatusHistory", "Refunds"];

    /// <summary>
    /// Creates a database user without a login (the development server accepts Windows authentication only, so a SQL login
    /// could not connect) with the rights of the design, and runs the action; `EXECUTE AS USER` applies exactly its permissions.
    /// </summary>
    private async Task WithRuntimeUserAsync(Func<string, Task> action)
    {
        var user = "rt_" + Guid.NewGuid().ToString("N")[..12];
        await using var admin = new SqlConnection(database.ConnectionString);
        await admin.OpenAsync(Token);
        async Task Run(string sql)
        {
            await using var command = new SqlCommand(sql, admin);
            await command.ExecuteNonQueryAsync(Token);
        }

        await Run($"CREATE USER [{user}] WITHOUT LOGIN");
        try
        {
            await Run($"ALTER ROLE db_datareader ADD MEMBER [{user}]");
            await Run($"ALTER ROLE db_datawriter ADD MEMBER [{user}]");
            foreach (var table in AppendOnly)
            {
                await Run($"DENY UPDATE, DELETE ON dbo.[{table}] TO [{user}]");
            }

            await action(user);
        }
        finally
        {
            await Run($"IF USER_ID('{user}') IS NOT NULL DROP USER [{user}]");
        }
    }

    /// <summary>Every connection the application opens runs as the restricted user.</summary>
    private sealed class ImpersonationInterceptor(string user) : Microsoft.EntityFrameworkCore.Diagnostics.DbConnectionInterceptor
    {
        public override async Task ConnectionOpenedAsync(
            System.Data.Common.DbConnection connection,
            Microsoft.EntityFrameworkCore.Diagnostics.ConnectionEndEventData eventData,
            CancellationToken cancellationToken = default)
        {
            await using var command = connection.CreateCommand();
            command.CommandText = $"EXECUTE AS USER = '{user}'";
            await command.ExecuteNonQueryAsync(cancellationToken);
        }
    }

    private static async Task<int?> DeniedAsync(SqlConnection connection, string sql)
    {
        try
        {
            await using var command = new SqlCommand(sql, connection);
            await command.ExecuteNonQueryAsync(Token);
            return null;
        }
        catch (SqlException exception)
        {
            return exception.Number;
        }
    }

    [Fact]
    public async Task The_runtime_user_cannot_change_the_schema_or_rewrite_the_append_only_tables()
    {
        await WithRuntimeUserAsync(async user =>
        {
            await using var runtime = new SqlConnection(database.ConnectionString);
            await runtime.OpenAsync(Token);
            await using (var impersonate = new SqlCommand($"EXECUTE AS USER = '{user}'", runtime))
            {
                await impersonate.ExecuteNonQueryAsync(Token);
            }

            // 229 and 230: the permission was denied on an object or a column; 262: on the database; 1088 and 3701: the object cannot be found or dropped.
            int[] denied = [229, 230, 262, 1088, 3701, 15151, 15247];
            string[] forbidden =
            [
                "ALTER TABLE dbo.Products ADD Injected int NULL",
                "CREATE TABLE dbo.Injected (Id int)",
                "DROP TABLE dbo.Products",
                "TRUNCATE TABLE dbo.Products",
                "CREATE INDEX IX_Injected ON dbo.Products (Slug)",
                "DELETE FROM dbo.AuditLogEntries",
                "UPDATE dbo.AuditLogEntries SET CreatedAtUtc = CreatedAtUtc",
                "DELETE FROM dbo.StockMovements",
                "UPDATE dbo.StockMovements SET CreatedAtUtc = CreatedAtUtc",
                "DELETE FROM dbo.OrderStatusHistory",
                "UPDATE dbo.OrderStatusHistory SET CreatedAtUtc = CreatedAtUtc",
                "DELETE FROM dbo.Refunds",
                "UPDATE dbo.Refunds SET RecordedAtUtc = RecordedAtUtc",
                "CREATE USER injected WITHOUT LOGIN",
            ];
            foreach (var sql in forbidden)
            {
                var number = await DeniedAsync(runtime, sql);
                Assert.True(number is { } n && denied.Contains(n), $"{sql} -> {(number is null ? "allowed" : number.ToString())}");
            }

            // What the application needs still works: read, and write on an ordinary table.
            Assert.Null(await DeniedAsync(runtime, "SELECT TOP 1 * FROM dbo.AuditLogEntries"));
            Assert.Null(await DeniedAsync(runtime, "UPDATE dbo.Coupons SET RedeemedCount = RedeemedCount WHERE 1 = 0"));
        });
    }

    /// <summary>The whole order life, with payments, refunds, settings and audit entries, runs under the restricted login.</summary>
    [Fact]
    public async Task The_application_works_with_the_restricted_runtime_user()
    {
        await WithRuntimeUserAsync(async user =>
        {
            await using var app = new AuthHarness(database,
                configureServices: services => services.AddSingleton<Microsoft.EntityFrameworkCore.Diagnostics.IInterceptor>(new ImpersonationInterceptor(user)));
            var admin = await app.NewAdminAsync();
            var (customer, number) = await app.PaidOnlineAsync(admin, price: 100m, quantity: 2);
            await app.StatusSetAsync(admin, number, "Processing");
            await app.StatusSetAsync(admin, number, "Shipped");
            await app.StatusSetAsync(admin, number, "DeliveryFailed", "Nobody at the address");
            await app.RecordRefundAsync(admin, number);

            var (buyer, _) = await app.ShopperAsync(admin, price: 40m, quantity: 1, stock: 5);
            var cash = (await app.OrderedAsync(buyer, await app.NewAddressAsync(buyer))).Text("orderNumber");
            Assert.Equal(HttpStatusCode.OK, (await app.AdminCancelAsync(admin, cash)).Status);

            var product = await app.NewProductAsync(admin);
            Assert.True(product.Id() > 0);
            Assert.Equal(HttpStatusCode.OK, (await app.SendAsync(HttpMethod.Get, "admin/activity-log", bearer: admin.AccessToken)).Status);
            Assert.NotNull(customer);
            await app.AssertConsistentAsync([number, cash], []);
        });
    }
}
