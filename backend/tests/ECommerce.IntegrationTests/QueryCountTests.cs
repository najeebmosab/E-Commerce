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
    public async Task A_public_list_takes_at_most_five_commands(string address)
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

        // At least one, so that a silent log cannot pass the test.
        Assert.InRange(commands, 1, 5);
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

        Assert.InRange(commands, 1, 5);
    }
}
