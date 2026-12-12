using System.Net;
using ECommerce.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

public class BrandTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_brand_is_added_renamed_and_deleted_and_its_name_is_unique()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var name = Unique("Tessel");
        Task<Reply> Add(string value) => app.SendAsync(HttpMethod.Post, "admin/brands", new { name = value }, admin.AccessToken);

        var brand = Expect(HttpStatusCode.Created, await Add($"  {name} "));
        var again = await Add(name.ToUpperInvariant());
        var empty = await Add("  ");

        Assert.Equal(name, brand.GetProperty("name").GetString());
        Assert.Equal("duplicate_name", again.Code);
        Assert.Equal(HttpStatusCode.BadRequest, empty.Status);

        var path = $"admin/brands/{brand.Id()}";
        var other = Unique("Other");
        Expect(HttpStatusCode.Created, await Add(other));
        var taken = await app.SendAsync(HttpMethod.Put, path, new { name = other, rowVersion = brand.Version() }, admin.AccessToken);
        var renamed = Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Put, path, new { name = name + " Co", rowVersion = brand.Version() }, admin.AccessToken));
        var stale = await app.SendAsync(HttpMethod.Put, path, new { name, rowVersion = brand.Version() }, admin.AccessToken);

        Assert.Equal("duplicate_name", taken.Code);
        Assert.Equal(name + " Co", renamed.GetProperty("name").GetString());
        Assert.Equal("concurrency_conflict", stale.Code);
        Assert.Equal(HttpStatusCode.NoContent, (await app.SendAsync(HttpMethod.Delete, path, bearer: admin.AccessToken)).Status);
    }

    [Fact]
    public async Task A_brand_in_use_stays_and_only_brands_with_published_products_are_public()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var category = await app.NewCategoryAsync(admin);
        var drafted = Expect(HttpStatusCode.Created,
            await app.SendAsync(HttpMethod.Post, "admin/brands", new { name = Unique("Draft only") }, admin.AccessToken));
        var selling = Expect(HttpStatusCode.Created,
            await app.SendAsync(HttpMethod.Post, "admin/brands", new { name = Unique("Selling") }, admin.AccessToken));
        await using (var db = app.Db())
        {
            db.Products.Add(new Product { CategoryId = category.Id(), BrandId = drafted.Id(), Slug = Guid.NewGuid().ToString("N") });
            db.Products.Add(new Product
            {
                CategoryId = category.Id(), BrandId = selling.Id(), Slug = Guid.NewGuid().ToString("N"),
                Status = ProductStatus.Published, PublishedAtUtc = DateTime.UtcNow,
            });
            await db.SaveChangesAsync(Token);
        }

        var delete = await app.SendAsync(HttpMethod.Delete, $"admin/brands/{drafted.Id()}", bearer: admin.AccessToken);
        var publicIds = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "brands"))
            .GetProperty("items").EnumerateArray().Select(b => b.Id()).ToList();
        var all = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/brands", bearer: admin.AccessToken))
            .GetProperty("items").EnumerateArray().Single(b => b.Id() == drafted.Id());

        Assert.Equal("in_use", delete.Code);
        Assert.Contains(selling.Id(), publicIds);
        Assert.DoesNotContain(drafted.Id(), publicIds);
        Assert.Equal(1, all.GetProperty("productCount").GetInt32());
    }
}
