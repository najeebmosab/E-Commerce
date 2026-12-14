using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>
/// adminListInventory. The threshold is one row shared by every test, so the only test that changes it
/// is in this class and puts it back.
/// </summary>
public class InventoryListTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static int[] Quantities(JsonElement page) => page.Items().Select(i => i.Number("quantity")).Order().ToArray();

    [Fact]
    public async Task A_variant_at_the_threshold_is_low_and_one_above_it_is_not()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var tag = InventoryHarness.Tag();
        foreach (var stock in new[] { 0, 1, 5, 6 })
        {
            await app.NewStockedAsync(admin, stock, $"{tag}-{stock}");
        }

        var all = await app.InventoryAsync(admin, $"q={tag}");
        var low = await app.InventoryAsync(admin, $"q={tag}&filter=low");
        var empty = await app.InventoryAsync(admin, $"q={tag}&filter=out");

        Assert.Equal(5, all.Number("lowStockThreshold"));
        Assert.Equal([0, 1, 5, 6], Quantities(all));
        Assert.Equal([0, 1, 5], Quantities(low));
        Assert.Equal([0], Quantities(empty));
        Assert.Equal((4, 3, 1), (all.Number("totalItems"), low.Number("totalItems"), empty.Number("totalItems")));
        Assert.All(all.Items(), item =>
            Assert.Equal(item.Number("quantity") <= 5, item.GetProperty("isLowStock").GetBoolean()));
        // The same figures whichever filter is chosen: they label the three choices.
        foreach (var page in new[] { all, low, empty })
        {
            var counts = page.GetProperty("counts");
            Assert.Equal((4, 3, 1), (counts.Number("all"), counts.Number("low"), counts.Number("out")));
        }
    }

    [Fact]
    public async Task The_threshold_is_the_one_in_the_settings()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var tag = InventoryHarness.Tag();
        await app.NewStockedAsync(admin, 2, tag + "-a");
        await app.NewStockedAsync(admin, 3, tag + "-b");
        await using var db = app.Db();
        var before = await db.StoreSettings.Select(s => s.LowStockThreshold).SingleAsync(Token);

        try
        {
            await db.StoreSettings.ExecuteUpdateAsync(s => s.SetProperty(x => x.LowStockThreshold, 2), Token);
            var low = await app.InventoryAsync(admin, $"q={tag}&filter=low");

            Assert.Equal(2, low.Number("lowStockThreshold"));
            Assert.Equal([2], Quantities(low));
        }
        finally
        {
            await db.StoreSettings.ExecuteUpdateAsync(s => s.SetProperty(x => x.LowStockThreshold, before), Token);
        }
    }

    [Fact]
    public async Task Each_variant_is_a_row_with_its_names_in_the_language_asked_for_and_found_by_any_of_them()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var unique = Guid.NewGuid().ToString("N")[..8];
        var (english, arabic, hebrew) = ($"Lamp {unique}", $"مصباح {unique}", $"מנורה {unique}");
        var category = (await app.NewCategoryAsync(admin)).Id();
        var product = Expect(HttpStatusCode.Created, await app.SendAsync(HttpMethod.Post, "admin/products",
            new { name = Text(english, arabic, hebrew), categoryId = category }, admin.AccessToken));
        product = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"admin/products/{product.Id()}/options",
            new
            {
                options = new[]
                {
                    new { name = Text("Colour"), values = new[] { new { name = Text("Rust", "صدئ", "חלודה") } } },
                    // No Arabic or Hebrew: the English name stands in.
                    new { name = Text("Size"), values = new[] { new { name = Text("Small") } } },
                },
                rowVersion = product.Version(),
            }, admin.AccessToken));
        var values = product.GetProperty("options").EnumerateArray()
            .Select(option => option.GetProperty("values")[0].Id()).ToArray();
        var sku = InventoryHarness.Tag();
        Expect(HttpStatusCode.Created, await app.SendAsync(HttpMethod.Post, $"admin/products/{product.Id()}/variants",
            new { sku, price = 10, optionValueIds = values, initialStock = 4 }, admin.AccessToken));

        foreach (var (language, name, options) in new[]
        {
            ("en", english, "Rust / Small"), ("ar", arabic, "صدئ / Small"), ("he", hebrew, "חלודה / Small"),
        })
        {
            var row = Assert.Single((await app.InventoryAsync(admin, "q=" + Uri.EscapeDataString(name), language)).Items());

            Assert.Equal(name, row.GetProperty("productName").GetString());
            Assert.Equal(options, row.GetProperty("options").GetString());
            Assert.Equal(sku, row.GetProperty("sku").GetString());
            Assert.Equal(4, row.Number("quantity"));
            Assert.True(row.GetProperty("isActive").GetBoolean());
        }

        // A name in another language than the one shown, and part of a SKU in the other letter case.
        var across = await app.InventoryAsync(admin, "q=" + Uri.EscapeDataString(hebrew), "ar");
        var bySku = await app.InventoryAsync(admin, "q=" + sku.ToLowerInvariant());
        Assert.Equal(arabic, Assert.Single(across.Items()).GetProperty("productName").GetString());
        Assert.Single(bySku.Items());
        Assert.Empty((await app.InventoryAsync(admin, "q=" + Uri.EscapeDataString($"missing {unique}"))).Items());
    }

    [Fact]
    public async Task A_product_without_options_has_no_option_text_and_its_picture_is_given()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var sku = InventoryHarness.Tag();
        var variant = await app.NewStockedAsync(admin, 1, sku);
        await using var db = app.Db();
        var productId = await db.ProductVariants.Where(v => v.Id == variant.Id()).Select(v => v.ProductId).SingleAsync(Token);

        var without = Assert.Single((await app.InventoryAsync(admin, "q=" + sku)).Items());
        db.ProductImages.Add(new ECommerce.Domain.Catalog.ProductImage
        {
            ProductId = productId, StorageKey = $"{sku}.webp", ContentType = "image/webp",
            SizeBytes = 1, Width = 1, Height = 1, IsPrimary = true,
        });
        await db.SaveChangesAsync(Token);
        var with = Assert.Single((await app.InventoryAsync(admin, "q=" + sku)).Items());

        Assert.False(without.TryGetProperty("options", out var none) && none.ValueKind != JsonValueKind.Null);
        Assert.Equal($"/api/v1/media/{sku}.webp", with.GetProperty("imageUrl").GetString());
    }

    [Fact]
    public async Task Pages_hold_every_variant_once_and_the_size_is_capped()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var tag = InventoryHarness.Tag();
        // Two products with one name, so that only the identifiers can order them.
        var name = Unique("Twin");
        for (var i = 0; i < 5; i++)
        {
            await app.NewStockedAsync(admin, i, $"{tag}-{i}", name);
        }

        var seen = new List<int>();
        for (var page = 1; page <= 3; page++)
        {
            var found = await app.InventoryAsync(admin, $"q={tag}&pageSize=2&page={page}");
            Assert.Equal((page, 2, 5, 3),
                (found.Number("page"), found.Number("pageSize"), found.Number("totalItems"), found.Number("totalPages")));
            seen.AddRange(found.Items().Select(item => item.Number("variantId")));
        }

        Assert.Equal(5, seen.Distinct().Count());
        Assert.Empty((await app.InventoryAsync(admin, $"q={tag}&pageSize=2&page=4")).Items());
        Assert.Equal(100, (await app.InventoryAsync(admin, "pageSize=5000")).Number("pageSize"));
        Assert.Equal(20, (await app.InventoryAsync(admin, "")).Number("pageSize"));
    }

    [Theory]
    [InlineData("filter=empty", "filter")]
    [InlineData("page=0", "page")]
    [InlineData("pageSize=0", "pageSize")]
    public async Task A_query_that_cannot_be_answered_is_refused(string query, string field)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();

        var reply = await app.SendAsync(HttpMethod.Get, "admin/inventory?" + query, bearer: admin.AccessToken);

        Assert.Equal(HttpStatusCode.BadRequest, reply.Status);
        Assert.True(reply.Json.GetProperty("errors").TryGetProperty(field, out _), reply.Body);
    }

    [Theory]
    [InlineData("GET", "admin/inventory")]
    [InlineData("GET", "admin/inventory/{0}/movements")]
    [InlineData("POST", "admin/inventory/{0}/adjustments")]
    public async Task Inventory_is_for_administrators_only(string method, string address)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var variant = await app.NewStockedAsync(admin, 3);
        var path = string.Format(System.Globalization.CultureInfo.InvariantCulture, address, variant.Id());
        object? body = method == "POST"
            ? new { quantityChange = 1, note = "Not allowed", clientRequestId = Guid.NewGuid() }
            : null;

        var anonymous = await app.SendAsync(new HttpMethod(method), path, body);
        var asCustomer = await app.SendAsync(new HttpMethod(method), path, body, customer.AccessToken);

        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.Status);
        Assert.Equal(HttpStatusCode.Forbidden, asCustomer.Status);
        await using var db = app.Db();
        Assert.Equal(3, await db.InventoryItems.Where(i => i.VariantId == variant.Id()).Select(i => i.Quantity).SingleAsync(Token));
    }
}
