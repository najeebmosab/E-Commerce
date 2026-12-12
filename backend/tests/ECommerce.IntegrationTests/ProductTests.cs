using System.Net;
using System.Text.Json;
using ECommerce.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

public class ProductTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_new_product_is_a_draft_with_a_fixed_address_and_is_logged()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var name = Unique("Dome Lamp");

        var first = await app.NewProductAsync(admin, name);
        var second = await app.NewProductAsync(admin, name);
        var renamed = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"admin/products/{first.Id()}",
            new
            {
                name = Text("Another name", ar: "مصباح"),
                description = Text("A <b>plain</b> text.", ar: "وصف"),
                categoryId = first.GetProperty("categoryId").GetInt32(),
                rowVersion = first.Version(),
            },
            admin.AccessToken));

        Assert.Equal("Draft", first.GetProperty("status").GetString());
        var slug = first.GetProperty("slug").GetString()!;
        Assert.StartsWith("dome-lamp-", slug);
        Assert.NotEqual(slug, second.GetProperty("slug").GetString());
        Assert.Equal(slug, renamed.GetProperty("slug").GetString());
        // Stored and returned as written: it is text, never markup.
        Assert.Equal("A <b>plain</b> text.", renamed.GetProperty("description").GetProperty("en").GetString());
        await using var db = app.Db();
        var actions = await db.AuditLogEntries.Where(a => a.TargetType == "Product" && a.TargetId == first.Id().ToString())
            .OrderBy(a => a.Id).Select(a => new { a.Action, a.ActorUserId, a.CorrelationId }).ToListAsync(Token);
        Assert.Equal(["product.created", "product.updated"], actions.Select(a => a.Action));
        Assert.All(actions, a => Assert.NotNull(a.ActorUserId));
        Assert.All(actions, a => Assert.NotNull(a.CorrelationId));
    }

    [Fact]
    public async Task Input_is_checked_on_the_server()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        Task<Reply> Post(object body) => app.SendAsync(HttpMethod.Post, "admin/products", body, admin.AccessToken);

        var empty = await Post(new { name = Text("") });
        var unknown = await Post(new { name = Text("X"), categoryId = int.MaxValue, brandId = int.MaxValue });
        var description = await Post(new { name = Text("X"), description = Text("y", he: "z"), categoryId = int.MaxValue });
        var tooLong = await Post(new { name = Text(new string('x', 151)), categoryId = 1 });
        var assigned = await Post(new { name = Text("X"), categoryId = 1, status = "Published" });

        Assert.Equal(HttpStatusCode.BadRequest, empty.Status);
        Assert.True(unknown.Json.GetProperty("errors").TryGetProperty("categoryId", out _), unknown.Body);
        Assert.True(unknown.Json.GetProperty("errors").TryGetProperty("brandId", out _), unknown.Body);
        Assert.True(description.Json.GetProperty("errors").TryGetProperty("name.he", out _), description.Body);
        Assert.True(tooLong.Json.GetProperty("errors").TryGetProperty("name.en", out _), tooLong.Body);
        // A status cannot be slipped in with the other fields.
        Assert.Equal(HttpStatusCode.BadRequest, assigned.Status);
    }

    [Theory]
    [InlineData("Draft", "Published", true)]
    [InlineData("Draft", "Archived", true)]
    [InlineData("Draft", "Draft", false)]
    [InlineData("Published", "Draft", true)]
    [InlineData("Published", "Archived", true)]
    [InlineData("Published", "Published", false)]
    [InlineData("Archived", "Draft", true)]
    [InlineData("Archived", "Published", false)]
    [InlineData("Archived", "Archived", false)]
    public async Task The_status_changes_only_along_the_life_cycle(string from, string to, bool allowed)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        await app.AddImageAndVariantAsync(product.Id());
        await using (var db = app.Db())
        {
            var stored = await db.Products.SingleAsync(p => p.Id == product.Id(), Token);
            stored.Status = Enum.Parse<ProductStatus>(from);
            stored.PublishedAtUtc = stored.Status == ProductStatus.Published ? DateTime.UtcNow : null;
            await db.SaveChangesAsync(Token);
        }

        product = await app.GetProductAsync(admin, product.Id());
        var reply = await app.SetStatusAsync(admin, product.Id(), to, product.Version());

        if (allowed)
        {
            Assert.Equal(to, Expect(HttpStatusCode.OK, reply).GetProperty("status").GetString());
        }
        else
        {
            Assert.Equal(HttpStatusCode.Conflict, reply.Status);
            Assert.Equal("invalid_transition", reply.Code);
        }
    }

    [Theory]
    [InlineData(false, true, 10)]
    [InlineData(true, false, 10)]
    public async Task Publishing_needs_an_image_and_an_active_variant(bool image, bool active, int price)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        await app.AddImageAndVariantAsync(product.Id(), price, active);
        if (!image)
        {
            await using var db = app.Db();
            await db.ProductImages.Where(i => i.ProductId == product.Id()).ExecuteDeleteAsync(Token);
        }

        var reply = await app.SetStatusAsync(admin, product.Id(), "Published", product.Version());

        Assert.Equal(HttpStatusCode.UnprocessableEntity, reply.Status);
        Assert.Equal("publish_requirements_not_met", reply.Code);
        Assert.Equal("Draft", (await app.GetProductAsync(admin, product.Id())).GetProperty("status").GetString());
    }

    [Fact]
    public async Task The_list_finds_by_name_or_sku_counts_by_status_and_shows_each_rows_figures()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var word = Unique("Listed").Replace(" ", "");
        var plain = await app.NewProductAsync(admin, word + " plain");
        var full = await app.NewProductAsync(admin, word + " full");
        await app.AddImageAndVariantAsync(full.Id(), 30);
        var sku = (await app.GetProductAsync(admin, full.Id())).GetProperty("variants")[0].GetProperty("sku").GetString()!;
        Expect(HttpStatusCode.OK, await app.SetStatusAsync(admin, full.Id(), "Published", full.Version()));
        async Task<JsonElement> List(string query) => Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Get, "admin/products?" + query, bearer: admin.AccessToken));

        var all = await List("q=" + word);
        var published = await List($"q={word}&status=Published&pageSize=5000");
        var bySku = await List("q=" + sku[2..12].ToUpperInvariant());

        Assert.Equal([full.Id(), plain.Id()], all.GetProperty("items").EnumerateArray().Select(i => i.Id()));
        var counts = published.GetProperty("statusCounts");
        Assert.Equal((2, 1, 1, 0), (counts.GetProperty("all").GetInt32(), counts.GetProperty("draft").GetInt32(),
            counts.GetProperty("published").GetInt32(), counts.GetProperty("archived").GetInt32()));
        Assert.Equal((1, 100), (published.GetProperty("totalItems").GetInt32(), published.GetProperty("pageSize").GetInt32()));
        var row = Assert.Single(published.GetProperty("items").EnumerateArray());
        // The price on sale, the number of variants and the first one's SKU.
        Assert.Equal((30m, 1, sku), (row.GetProperty("priceFrom").GetDecimal(),
            row.GetProperty("variantCount").GetInt32(), row.GetProperty("sku").GetString()));
        Assert.NotEmpty(row.GetProperty("categoryName").GetString()!);
        Assert.StartsWith("/api/v1/media/", row.GetProperty("imageUrl").GetString());
        Assert.Equal(full.Id(), Assert.Single(bySku.GetProperty("items").EnumerateArray()).Id());
        var draft = (await List($"q={word}&status=Draft")).GetProperty("items")[0];
        Assert.Equal(JsonValueKind.Null, draft.GetProperty("priceFrom").ValueKind);
    }

    [Fact]
    public async Task An_outdated_screen_cannot_overwrite_and_unknown_products_are_not_found()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var product = await app.NewProductAsync(admin);
        var path = $"admin/products/{product.Id()}";
        object Change(string name, string version) =>
            new { name = Text(name), categoryId = product.GetProperty("categoryId").GetInt32(), rowVersion = version };

        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, path, Change("First", product.Version()), admin.AccessToken));
        var stale = await app.SendAsync(HttpMethod.Put, path, Change("Second", product.Version()), admin.AccessToken);
        var staleStatus = await app.SetStatusAsync(admin, product.Id(), "Archived", product.Version());

        Assert.Equal("concurrency_conflict", stale.Code);
        Assert.Equal("concurrency_conflict", staleStatus.Code);
        Assert.Equal(HttpStatusCode.NotFound,
            (await app.SendAsync(HttpMethod.Get, $"admin/products/{int.MaxValue}", bearer: admin.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await app.SendAsync(HttpMethod.Get, path, bearer: customer.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Put, path, Change("x", "y"))).Status);
    }
}
