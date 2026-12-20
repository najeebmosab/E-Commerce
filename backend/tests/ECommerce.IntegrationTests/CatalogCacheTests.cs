using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>The short public catalog cache (performance audit B1): it must never show a stale price or stock after a write
/// the application knows about, never serve one language for another, never store a signed-in request, and never
/// influence what checkout charges.</summary>
public class CatalogCacheTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static async Task<JsonElement> ProductAsync(AuthHarness app, string slug, string? bearer = null, string? language = null) =>
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "products/" + slug, bearer: bearer, language: language));

    private static async Task<string> SlugAsync(AuthHarness app, int productId)
    {
        await using var db = app.Db();
        return await db.Products.Where(p => p.Id == productId).Select(p => p.Slug).SingleAsync(Token);
    }

    private static decimal PriceOf(JsonElement product) =>
        product.GetProperty("variants")[0].GetProperty("price").GetDecimal();

    [Fact]
    public async Task A_second_anonymous_read_is_served_from_the_cache()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, 5, 10m);
        var slug = await SlugAsync(app, item.ProductId);
        Assert.Equal(10m, PriceOf(await ProductAsync(app, slug)));

        // A write that bypasses the application (and so its eviction): the stored answer is still served within its lifetime.
        await using (var db = app.Db())
        {
            await db.ProductVariants.Where(v => v.Id == item.VariantId)
                .ExecuteUpdateAsync(set => set.SetProperty(v => v.Price, 99m), Token);
        }

        Assert.Equal(10m, PriceOf(await ProductAsync(app, slug)));
    }

    [Fact]
    public async Task A_price_change_through_the_administration_is_visible_at_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, 5, 10m);
        var slug = await SlugAsync(app, item.ProductId);
        Assert.Equal(10m, PriceOf(await ProductAsync(app, slug)));

        var variant = (await app.GetProductAsync(admin, item.ProductId)).GetProperty("variants").EnumerateArray().Single();
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"admin/products/{item.ProductId}/variants/{item.VariantId}",
            new { sku = variant.GetProperty("sku").GetString(), price = 25m, isActive = true, rowVersion = variant.Version() },
            admin.AccessToken));

        Assert.Equal(25m, PriceOf(await ProductAsync(app, slug)));
    }

    [Fact]
    public async Task Placing_an_order_updates_the_stock_that_visitors_see_at_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, 10m, quantity: 1, stock: 1);
        var slug = await SlugAsync(app, item.ProductId);
        Assert.Equal(1, (await ProductAsync(app, slug)).GetProperty("variants")[0].GetProperty("availableQuantity").GetInt32());

        Expect(HttpStatusCode.Created, await app.OrderAsync(customer, await app.NewAddressAsync(customer)));

        Assert.Equal(0, (await ProductAsync(app, slug)).GetProperty("variants")[0].GetProperty("availableQuantity").GetInt32());
    }

    [Fact]
    public async Task Checkout_charges_the_database_price_even_while_the_cache_holds_an_old_one()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, 10m, quantity: 1, stock: 5);
        var slug = await SlugAsync(app, item.ProductId);
        Assert.Equal(10m, PriceOf(await ProductAsync(app, slug)));

        await using (var db = app.Db())
        {
            await db.ProductVariants.Where(v => v.Id == item.VariantId)
                .ExecuteUpdateAsync(set => set.SetProperty(v => v.Price, 40m), Token);
        }

        Assert.Equal(10m, PriceOf(await ProductAsync(app, slug))); // stale on display, within the lifetime
        var quote = await app.QuotedAsync(customer);
        Assert.Equal(40m, quote.GetProperty("subtotal").GetDecimal()); // authoritative at checkout
    }

    [Fact]
    public async Task Each_language_has_its_own_cached_answer()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, 5, 10m);
        var slug = await SlugAsync(app, item.ProductId);
        await using (var db = app.Db())
        {
            db.ProductTranslations.Add(new ECommerce.Domain.Catalog.ProductTranslation
                { ProductId = item.ProductId, LanguageCode = "ar", Name = "مصباح" });
            await db.SaveChangesAsync(Token);
        }

        var english = (await ProductAsync(app, slug, language: "en")).GetProperty("name").GetString();
        var arabic = (await ProductAsync(app, slug, language: "ar")).GetProperty("name").GetString();
        var englishAgain = (await ProductAsync(app, slug, language: "en")).GetProperty("name").GetString();

        Assert.Equal("مصباح", arabic);
        Assert.NotEqual(english, arabic);
        Assert.Equal(english, englishAgain);
    }

    [Fact]
    public async Task A_signed_in_request_is_never_stored_or_answered_from_the_cache()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var item = await app.NewOnSaleAsync(admin, 5, 10m);
        var slug = await SlugAsync(app, item.ProductId);
        Assert.Equal(10m, PriceOf(await ProductAsync(app, slug, customer.AccessToken)));

        await using (var db = app.Db())
        {
            await db.ProductVariants.Where(v => v.Id == item.VariantId)
                .ExecuteUpdateAsync(set => set.SetProperty(v => v.Price, 77m), Token);
        }

        Assert.Equal(77m, PriceOf(await ProductAsync(app, slug, customer.AccessToken)));
    }
}
