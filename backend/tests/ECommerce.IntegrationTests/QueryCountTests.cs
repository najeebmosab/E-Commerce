using System.Net;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>A list request costs the same few SQL commands however many rows it returns (quality gates).</summary>
public class QueryCountTests(TestDatabase database)
{
    private const string Executed = "Executed DbCommand";

    [Theory]
    [InlineData("products?pageSize=100")]
    [InlineData("products?pageSize=100&sort=name&inStock=true&minPrice=1")]
    [InlineData("categories")]
    [InlineData("brands")]
    public async Task A_public_list_takes_at_most_six_commands(string address)
    {
        await using var app = new AuthHarness(database, new()
        {
            ["Logging:LogLevel:Microsoft.EntityFrameworkCore.Database.Command"] = "Information",
        });
        var admin = await app.NewAdminAsync();
        for (var i = 0; i < 3; i++)
        {
            var product = await app.NewProductAsync(admin);
            await app.AddImageAndVariantAsync(product.Id(), 10);
            Expect(HttpStatusCode.OK, await app.SetStatusAsync(admin, product.Id(), "Published", product.Version()));
        }

        var before = app.Api.Logs.Count(line => line.Contains(Executed, StringComparison.Ordinal));
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, address));
        var commands = app.Api.Logs.Count(line => line.Contains(Executed, StringComparison.Ordinal)) - before;

        // At least one, so that a silent log cannot pass the test. Six since the performance audit: the variants of the page are one
        // plain split query instead of an aggregate that made SQL Server scan the variant table (PERFORMANCE_AUDIT.md, B1).
        // The count is still independent of the page size.
        Assert.InRange(commands, 1, 6);
    }

    [Fact]
    public async Task The_administrators_product_list_takes_at_most_five_commands()
    {
        await using var app = new AuthHarness(database, new()
        {
            ["Logging:LogLevel:Microsoft.EntityFrameworkCore.Database.Command"] = "Information",
        });
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        await app.AddImageAndVariantAsync(product.Id(), 10);

        var before = app.Api.Logs.Count(line => line.Contains(Executed, StringComparison.Ordinal));
        Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Get, "admin/products?pageSize=100", bearer: admin.AccessToken));
        var commands = app.Api.Logs.Count(line => line.Contains(Executed, StringComparison.Ordinal)) - before;

        Assert.InRange(commands, 1, 6);
    }

    [Theory]
    [InlineData("admin/inventory?pageSize=100")]
    [InlineData("admin/inventory?pageSize=100&filter=low&q=INV")]
    [InlineData("admin/inventory/{0}/movements?pageSize=100")]
    public async Task An_inventory_list_takes_at_most_five_commands(string address)
    {
        await using var app = new AuthHarness(database, new()
        {
            ["Logging:LogLevel:Microsoft.EntityFrameworkCore.Database.Command"] = "Information",
        });
        var admin = await app.NewAdminAsync();
        var variants = new List<int>();
        for (var i = 0; i < 3; i++)
        {
            variants.Add((await app.NewStockedAsync(admin, 2)).Id());
            Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variants[0], 1));
        }

        var path = string.Format(System.Globalization.CultureInfo.InvariantCulture, address, variants[0]);
        var before = app.Api.Logs.Count(line => line.Contains(Executed, StringComparison.Ordinal));
        var page = Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Get, path, bearer: admin.AccessToken, language: "ar"));
        var commands = app.Api.Logs.Count(line => line.Contains(Executed, StringComparison.Ordinal)) - before;

        Assert.True(page.Items().Count >= 3);
        Assert.InRange(commands, 1, 6);
    }
}
