using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>
/// Deterministic regression test for the stale re-population race of the public catalog cache. A read that started before
/// a price change is held (after it has read the old price, before the response is stored) while the change is made; once
/// it is released it stores its old answer. Without the write version in the cache key it stores that answer under the key
/// later readers use, and they see the old price until it expires; with the version it lands under a key nobody asks for.
/// (Checked against the defective build by removing the version from the key: this test fails there.)
/// </summary>
public class CatalogCacheRaceTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    /// <summary>Parks the first matching product read after its action has produced the answer.</summary>
    private sealed class HoldingFilter : IAsyncActionFilter
    {
        private int armed;
        public SemaphoreSlim Parked { get; } = new(0);
        public SemaphoreSlim Release { get; } = new(0);
        public string? Slug { get; set; }
        public void Arm() => Interlocked.Exchange(ref armed, 1);

        public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
        {
            var executed = await next();
            if (Slug is not null && context.HttpContext.Request.Path.Value!.EndsWith("/products/" + Slug, StringComparison.Ordinal)
                && Interlocked.CompareExchange(ref armed, 0, 1) == 1)
            {
                Parked.Release();
                await Release.WaitAsync(Token);
            }

            _ = executed;
        }
    }

    [Fact]
    public async Task A_read_that_started_before_a_price_change_cannot_leave_the_old_price_in_the_cache()
    {
        var hold = new HoldingFilter();
        await using var app = new AuthHarness(database, configureServices: services =>
            services.Configure<MvcOptions>(options => options.Filters.Add(hold)));
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, 5, 10m);
        string slug;
        await using (var db = app.Db())
        {
            slug = await db.Products.Where(p => p.Id == item.ProductId).Select(p => p.Slug).SingleAsync(Token);
        }

        hold.Slug = slug;
        hold.Arm();
        var slowRead = app.SendAsync(HttpMethod.Get, "products/" + slug);
        await hold.Parked.WaitAsync(TimeSpan.FromSeconds(30), Token);

        var variant = (await app.GetProductAsync(admin, item.ProductId)).GetProperty("variants").EnumerateArray().Single();
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"admin/products/{item.ProductId}/variants/{item.VariantId}",
            new { sku = variant.GetProperty("sku").GetString(), price = 25m, isActive = true, rowVersion = variant.Version() },
            admin.AccessToken));

        hold.Release.Release();
        var old = Expect(HttpStatusCode.OK, await slowRead);
        Assert.Equal(10m, old.GetProperty("variants")[0].GetProperty("price").GetDecimal()); // it began before the change

        var after = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "products/" + slug));
        Assert.Equal(25m, after.GetProperty("variants")[0].GetProperty("price").GetDecimal());
    }
}
