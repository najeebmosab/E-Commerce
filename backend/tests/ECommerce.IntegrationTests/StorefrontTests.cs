using System.Net;
using System.Text.Json;
using ECommerce.Domain.Catalog;
using ECommerce.Domain.Inventory;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

public class StorefrontTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private sealed record Seeded(int Id, string Slug);

    /// <summary>Writes a product directly: the administration has its own tests.</summary>
    private static async Task<Seeded> SeedAsync(
        AuthHarness app, int categoryId, string name, decimal price, int stock = 5, int? brandId = null,
        ProductStatus status = ProductStatus.Published, DateTime? publishedAt = null, string? arabic = null,
        decimal? secondPrice = null)
    {
        await using var db = app.Db();
        var product = new Product
        {
            CategoryId = categoryId,
            BrandId = brandId,
            Slug = Guid.NewGuid().ToString("N"),
            Status = status,
            PublishedAtUtc = status == ProductStatus.Published ? publishedAt ?? DateTime.UtcNow : null,
        };
        product.Translations.Add(new ProductTranslation { LanguageCode = "en", Name = name, Description = "About " + name });
        if (arabic is not null)
        {
            product.Translations.Add(new ProductTranslation { LanguageCode = "ar", Name = arabic });
        }

        db.Products.Add(product);
        await db.SaveChangesAsync(Token);

        ProductVariant Variant(decimal value) =>
            new() { ProductId = product.Id, Sku = $"S-{Guid.NewGuid():N}", Price = value };
        var first = Variant(price);
        db.ProductVariants.Add(first);
        if (secondPrice is { } other)
        {
            // A second variant needs something to differ by.
            var option = new ProductOption { ProductId = product.Id, Position = 1 };
            option.Translations.Add(new ProductOptionTranslation { LanguageCode = "en", Name = "Size" });
            db.ProductOptions.Add(option);
            await db.SaveChangesAsync(Token);
            ProductOptionValue Value(string text)
            {
                var value = new ProductOptionValue { ProductId = product.Id, OptionId = option.Id };
                value.Translations.Add(new ProductOptionValueTranslation { LanguageCode = "en", Name = text });
                db.ProductOptionValues.Add(value);
                return value;
            }

            var (small, large, unused) = (Value("Small"), Value("Large"), Value("Unused"));
            await db.SaveChangesAsync(Token);
            first.Option1ValueId = small.Id;
            var second = Variant(other);
            second.Option1ValueId = large.Id;
            db.ProductVariants.Add(second);
        }

        await db.SaveChangesAsync(Token);
        db.InventoryItems.Add(new InventoryItem { VariantId = first.Id, Quantity = stock, UpdatedAtUtc = DateTime.UtcNow });
        await db.SaveChangesAsync(Token);
        return new Seeded(product.Id, product.Slug);
    }

    private static async Task<string> CategorySlugAsync(AuthHarness app, int id)
    {
        await using var db = app.Db();
        return await db.Categories.Where(c => c.Id == id).Select(c => c.Slug).SingleAsync(Token);
    }

    private static async Task<JsonElement> ListAsync(AuthHarness app, string query, string? language = null) =>
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "products?" + query, language: language));

    private static int[] Ids(JsonElement page) =>
        page.GetProperty("items").EnumerateArray().Select(item => item.Id()).ToArray();

    [Fact]
    public async Task Only_published_products_are_listed_searched_and_opened()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var category = (await app.NewCategoryAsync(admin)).Id();
        var word = Unique("hidden");
        var draft = await SeedAsync(app, category, word + " draft", 10, status: ProductStatus.Draft);
        var archived = await SeedAsync(app, category, word + " archived", 10, status: ProductStatus.Archived);
        var shown = await SeedAsync(app, category, word + " shown", 10);

        var page = await ListAsync(app, $"q={Uri.EscapeDataString(word)}");

        Assert.Equal([shown.Id], Ids(page));
        foreach (var product in new[] { draft, archived })
        {
            Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(HttpMethod.Get, "products/" + product.Slug)).Status);
        }

        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "products/" + shown.Slug));
    }

    [Fact]
    public async Task Each_filter_returns_what_matches_it()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var main = (await app.NewCategoryAsync(admin)).Id();
        var sub = (await app.NewCategoryAsync(admin, parentId: main)).Id();
        var brand = Expect(HttpStatusCode.Created,
            await app.SendAsync(HttpMethod.Post, "admin/brands", new { name = Unique("Kiln") }, admin.AccessToken)).Id();
        var cheap = await SeedAsync(app, main, "Cheap", 10, brandId: brand);
        var middle = await SeedAsync(app, sub, "Middle", 50, stock: 0);
        var dear = await SeedAsync(app, sub, "Dear", 90, secondPrice: 500);
        var inMain = $"category={await CategorySlugAsync(app, main)}&sort=price_asc";

        Assert.Equal([cheap.Id, middle.Id, dear.Id], Ids(await ListAsync(app, inMain)));
        Assert.Equal([middle.Id, dear.Id],
            Ids(await ListAsync(app, $"category={await CategorySlugAsync(app, sub)}&sort=price_asc")));
        Assert.Equal([cheap.Id], Ids(await ListAsync(app, $"{inMain}&brandId={brand}")));
        Assert.Equal([cheap.Id, middle.Id], Ids(await ListAsync(app, $"{inMain}&maxPrice=50")));
        Assert.Equal([middle.Id, dear.Id], Ids(await ListAsync(app, $"{inMain}&minPrice=50")));
        // The larger size is in the range although the price shown is lower.
        Assert.Equal([dear.Id], Ids(await ListAsync(app, $"{inMain}&minPrice=400&maxPrice=600")));
        Assert.Equal([cheap.Id, dear.Id], Ids(await ListAsync(app, $"{inMain}&inStock=true")));
        Assert.Empty(Ids(await ListAsync(app, "category=no-such-category")));
    }

    [Fact]
    public async Task Each_sort_orders_and_pages_show_every_match_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var category = (await app.NewCategoryAsync(admin)).Id();
        var day = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var names = new[] { "Delta", "Alpha", "Charlie", "Bravo", "Echo" };
        decimal[] prices = [20, 30, 10, 20, 20];
        var seeded = new List<Seeded>();
        for (var i = 0; i < names.Length; i++)
        {
            // The same moment for two of them: the order must still be fixed.
            seeded.Add(await SeedAsync(app, category, names[i], prices[i], publishedAt: day.AddHours(i == 4 ? 3 : i)));
        }

        var scope = $"category={await CategorySlugAsync(app, category)}";
        int[] Of(params int[] indexes) => indexes.Select(i => seeded[i].Id).ToArray();

        Assert.Equal(Of(4, 3, 2, 1, 0), Ids(await ListAsync(app, scope)));
        Assert.Equal(Of(2, 0, 3, 4, 1), Ids(await ListAsync(app, scope + "&sort=price_asc")));
        Assert.Equal(Of(1, 4, 3, 0, 2), Ids(await ListAsync(app, scope + "&sort=price_desc")));
        Assert.Equal(Of(1, 3, 2, 0, 4), Ids(await ListAsync(app, scope + "&sort=name")));

        var pages = new List<int>();
        for (var page = 1; page <= 3; page++)
        {
            var result = await ListAsync(app, $"{scope}&sort=price_asc&pageSize=2&page={page}");
            Assert.Equal((5, 3), (result.GetProperty("totalItems").GetInt32(), result.GetProperty("totalPages").GetInt32()));
            pages.AddRange(Ids(result));
        }

        Assert.Equal(Of(2, 0, 3, 4, 1), pages);
        Assert.Empty(Ids(await ListAsync(app, $"{scope}&pageSize=2&page=4")));
        Assert.Equal(100, (await ListAsync(app, $"{scope}&pageSize=5000")).GetProperty("pageSize").GetInt32());
    }

    [Theory]
    [InlineData("minPrice=10&maxPrice=5", "maxPrice")]
    [InlineData("minPrice=-1", "minPrice")]
    [InlineData("sort=random", "sort")]
    [InlineData("page=0", "page")]
    [InlineData("pageSize=0", "pageSize")]
    public async Task A_query_that_makes_no_sense_is_refused(string query, string field)
    {
        await using var app = new AuthHarness(database);

        var reply = await app.SendAsync(HttpMethod.Get, "products?" + query);

        Assert.Equal(HttpStatusCode.BadRequest, reply.Status);
        Assert.Contains(reply.Json.GetProperty("errors").EnumerateObject(),
            error => string.Equals(error.Name, field, StringComparison.OrdinalIgnoreCase));
    }

    [Theory]
    [InlineData("%")]
    [InlineData("' OR 1=1 --")]
    [InlineData("[a-z]")]
    public async Task Search_text_is_taken_literally(string text)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var category = (await app.NewCategoryAsync(admin)).Id();
        await SeedAsync(app, category, "Ordinary", 10);

        var page = await ListAsync(app,
            $"category={await CategorySlugAsync(app, category)}&q={Uri.EscapeDataString(text)}");

        Assert.Empty(Ids(page));
    }

    [Fact]
    public async Task A_product_is_described_in_the_asked_language_with_english_where_there_is_none()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var category = (await app.NewCategoryAsync(admin)).Id();
        var arabic = Unique("مصباح");
        var product = await SeedAsync(app, category, "Lamp", 25, stock: 3, arabic: arabic, secondPrice: 40);

        var detail = Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Get, "products/" + product.Slug, language: "ar"));
        var found = await ListAsync(app, "q=" + Uri.EscapeDataString(arabic), language: "he");

        Assert.Equal(arabic, detail.GetProperty("name").GetString());
        var option = detail.GetProperty("options")[0];
        Assert.Equal("Size", option.GetProperty("name").GetString());
        // A value nothing on sale uses is not offered.
        Assert.Equal(["Small", "Large"], option.GetProperty("values").EnumerateArray()
            .Select(v => v.GetProperty("name").GetString()));
        Assert.Equal([3, 0], detail.GetProperty("variants").EnumerateArray()
            .Select(v => v.GetProperty("availableQuantity").GetInt32()));
        var summary = Assert.Single(found.GetProperty("items").EnumerateArray());
        Assert.Equal("Lamp", summary.GetProperty("name").GetString());
        Assert.Equal((25m, true, true), (summary.GetProperty("priceFrom").GetDecimal(),
            summary.GetProperty("hasPriceRange").GetBoolean(), summary.GetProperty("inStock").GetBoolean()));
        Assert.Equal(JsonValueKind.Null, summary.GetProperty("defaultVariantId").ValueKind);
    }

    [Fact]
    public async Task An_inactive_variant_is_not_shown()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var category = (await app.NewCategoryAsync(admin)).Id();
        var product = await SeedAsync(app, category, "Chair", 25, secondPrice: 40);
        await using (var db = app.Db())
        {
            await db.ProductVariants.Where(v => v.ProductId == product.Id && v.Price == 25)
                .ExecuteUpdateAsync(set => set.SetProperty(v => v.IsActive, false), Token);
        }

        var detail = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "products/" + product.Slug));
        var summary = (await ListAsync(app, $"category={await CategorySlugAsync(app, category)}"))
            .GetProperty("items")[0];

        Assert.Equal(40m, Assert.Single(detail.GetProperty("variants").EnumerateArray()).GetProperty("price").GetDecimal());
        Assert.Equal(40m, summary.GetProperty("priceFrom").GetDecimal());
        Assert.False(summary.GetProperty("hasPriceRange").GetBoolean());
    }

    [Fact]
    public async Task The_store_information_is_public()
    {
        await using var app = new AuthHarness(database);
        await using (var scope = app.Api.Services.CreateAsyncScope())
        {
            await scope.ServiceProvider.GetRequiredService<ReferenceDataSeeder>().SeedAsync(Token);
        }

        var store = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "store"));

        Assert.NotEmpty(store.GetProperty("name").GetString()!);
        Assert.True(store.GetProperty("taxRate").GetDecimal() > 0);
        Assert.False(store.TryGetProperty("lowStockThreshold", out _));
    }
}
