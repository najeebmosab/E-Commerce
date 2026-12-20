using System.Net;
using System.Text.Json;
using static ECommerce.IntegrationTests.AdministrationHarness;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>The short dashboard-summary cache (performance audit, dashboard): same figures within the lifetime, fresh figures
/// once it is over (or when it is off), and the endpoint stays administrator-only.</summary>
public class DashboardCacheTests : IAsyncLifetime
{
    private readonly TestDatabase _own = new();

    public async ValueTask InitializeAsync()
    {
        await _own.InitializeAsync();
        await _own.NoDeliveryFeeAsync();
    }

    public async ValueTask DisposeAsync() => await _own.DisposeAsync();

    private static long Orders(JsonElement summary) => summary.GetProperty("totalOrders").GetInt64();

    [Fact]
    public async Task Within_its_lifetime_the_summary_is_the_stored_one_and_the_figures_stay_exact_once_it_is_off()
    {
        await using var cached = new AuthHarness(_own, new() { ["Dashboard:CacheSeconds"] = "300" });
        var admin = await cached.NewAdminAsync();
        Assert.Equal(0, Orders(await cached.DashboardAsync(admin)));

        await cached.CollectedCashAsync(admin, 100m, quantity: 1);
        // Within the lifetime the stored summary is served: the new order is not in it yet (the permitted staleness).
        Assert.Equal(0, Orders(await cached.DashboardAsync(admin)));

        await using var off = new AuthHarness(_own, new() { ["Dashboard:CacheSeconds"] = "0" });
        var admin2 = await off.NewAdminAsync();
        Assert.Equal(1, Orders(await off.DashboardAsync(admin2)));
    }

    [Fact]
    public async Task The_cached_summary_is_never_served_without_an_administrator()
    {
        await using var app = new AuthHarness(_own, new() { ["Dashboard:CacheSeconds"] = "300" });
        var admin = await app.NewAdminAsync();
        await app.DashboardAsync(admin);

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Get, "admin/dashboard")).Status);
        var customer = await app.NewCustomerAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Get, "admin/dashboard", bearer: customer.AccessToken)).Status);
    }
}
