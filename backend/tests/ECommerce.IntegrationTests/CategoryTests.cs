using System.Net;
using System.Text.Json;
using ECommerce.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

public class CategoryTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Categories_have_two_levels_and_a_third_is_refused()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();

        var main = await app.NewCategoryAsync(admin);
        var sub = await app.NewCategoryAsync(admin, parentId: main.Id());
        var third = await app.PostCategoryAsync(admin, Unique("Third"), sub.Id());
        var unknownParent = await app.PostCategoryAsync(admin, Unique("Lost"), int.MaxValue);

        Assert.Equal(main.Id(), sub.GetProperty("parentId").GetInt32());
        Assert.Equal(HttpStatusCode.UnprocessableEntity, third.Status);
        Assert.Equal("category_depth_exceeded", third.Code);
        Assert.Equal(HttpStatusCode.BadRequest, unknownParent.Status);
        Assert.Equal("not_allowed", FieldCode(unknownParent, "parentId"));
    }

    [Fact]
    public async Task The_english_name_is_required_and_unique_among_siblings()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var name = Unique("Lamps");
        var first = await app.NewCategoryAsync(admin, name);
        var other = await app.NewCategoryAsync(admin);

        var same = await app.PostCategoryAsync(admin, name.ToUpperInvariant());
        var elsewhere = await app.PostCategoryAsync(admin, name, other.Id());
        var empty = await app.PostCategoryAsync(admin, "   ");
        var long_ = await app.PostCategoryAsync(admin, new string('x', 101));

        Assert.Equal(HttpStatusCode.Conflict, same.Status);
        Assert.Equal("duplicate_name", same.Code);
        // The same words elsewhere are fine, and get their own address.
        var copy = Expect(HttpStatusCode.Created, elsewhere);
        await using var db = app.Db();
        var slugs = await db.Categories.Where(c => c.Id == first.Id() || c.Id == copy.Id()).Select(c => c.Slug).ToListAsync(Token);
        Assert.Equal(2, slugs.Distinct().Count());
        Assert.Equal("required", FieldCode(empty, "name.en"));
        Assert.Equal("too_long", FieldCode(long_, "name.en"));
    }

    [Fact]
    public async Task A_change_needs_the_version_that_was_read()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var category = await app.NewCategoryAsync(admin);
        var path = $"admin/categories/{category.Id()}";
        var renamed = Unique("Renamed");

        // Only a translation changes: the version must still be checked and replaced.
        var first = await app.SendAsync(HttpMethod.Put, path,
            new { name = Text(category.GetProperty("name").GetProperty("en").GetString()!, "مصابيح"), rowVersion = category.Version() },
            admin.AccessToken);
        var stale = await app.SendAsync(HttpMethod.Put, path, new { name = Text(renamed), rowVersion = category.Version() }, admin.AccessToken);
        var missing = await app.SendAsync(HttpMethod.Put, path, new { name = Text(renamed) }, admin.AccessToken);

        var updated = Expect(HttpStatusCode.OK, first);
        Assert.NotEqual(category.Version(), updated.Version());
        Assert.Equal("مصابيح", updated.GetProperty("name").GetProperty("ar").GetString());
        Assert.Equal(HttpStatusCode.Conflict, stale.Status);
        Assert.Equal("concurrency_conflict", stale.Code);
        Assert.Equal("required", FieldCode(missing, "rowVersion"));

        var cleared = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, path,
            new { name = Text(renamed, ""), rowVersion = updated.Version() }, admin.AccessToken));
        Assert.Equal(JsonValueKind.Null, cleared.GetProperty("name").GetProperty("ar").ValueKind);
    }

    [Fact]
    public async Task A_category_with_children_cannot_move_under_another_and_none_under_itself()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var parent = await app.NewCategoryAsync(admin);
        var child = await app.NewCategoryAsync(admin, parentId: parent.Id());
        var other = await app.NewCategoryAsync(admin);

        Task<Reply> Move(JsonElement category, int? parentId) => app.SendAsync(
            HttpMethod.Put, $"admin/categories/{category.Id()}",
            new { name = Text(Unique("Moved")), parentId, rowVersion = category.Version() }, admin.AccessToken);

        var parentUnderOther = await Move(parent, other.Id());
        var underItself = await Move(other, other.Id());
        var childToOther = await Move(child, other.Id());

        Assert.True(parentUnderOther.Code is "category_depth_exceeded", parentUnderOther.Body);
        Assert.Equal("not_allowed", FieldCode(underItself, "parentId"));
        Assert.Equal(other.Id(), Expect(HttpStatusCode.OK, childToOther).GetProperty("parentId").GetInt32());
    }

    [Fact]
    public async Task Only_an_unused_category_can_be_deleted()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var parent = await app.NewCategoryAsync(admin);
        var child = await app.NewCategoryAsync(admin, parentId: parent.Id());
        await using (var db = app.Db())
        {
            db.Products.Add(new Product { CategoryId = child.Id(), Slug = Guid.NewGuid().ToString("N") });
            await db.SaveChangesAsync(Token);
        }

        Task<Reply> Delete(int id) => app.SendAsync(HttpMethod.Delete, $"admin/categories/{id}", bearer: admin.AccessToken);

        Assert.Equal("in_use", (await Delete(parent.Id())).Code);
        Assert.Equal("in_use", (await Delete(child.Id())).Code);
        var empty = await app.NewCategoryAsync(admin, parentId: parent.Id());
        Assert.Equal(HttpStatusCode.NoContent, (await Delete(empty.Id())).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await Delete(empty.Id())).Status);
    }

    [Fact]
    public async Task Anyone_reads_the_tree_in_their_language_with_published_products_counted()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var english = Unique("Kitchen");
        var main = Expect(HttpStatusCode.Created, await app.SendAsync(HttpMethod.Post, "admin/categories",
            new { name = Text(english, he: "מטבח") }, admin.AccessToken));
        var sub = await app.NewCategoryAsync(admin, parentId: main.Id());
        await using (var db = app.Db())
        {
            db.Products.Add(new Product
            {
                CategoryId = sub.Id(), Slug = Guid.NewGuid().ToString("N"),
                Status = ProductStatus.Published, PublishedAtUtc = DateTime.UtcNow,
            });
            db.Products.Add(new Product { CategoryId = sub.Id(), Slug = Guid.NewGuid().ToString("N") });
            await db.SaveChangesAsync(Token);
        }

        async Task<JsonElement> Find(string language)
        {
            var reply = await app.SendAsync(HttpMethod.Get, "categories", language: language);
            return Expect(HttpStatusCode.OK, reply).GetProperty("items").EnumerateArray().Single(c => c.Id() == main.Id());
        }

        var hebrew = await Find("he-IL,he;q=0.9,en;q=0.5");
        var arabic = await Find("ar");

        Assert.Equal("מטבח", hebrew.GetProperty("name").GetString());
        Assert.Equal(english, arabic.GetProperty("name").GetString());
        // Drafts are not counted; the main category includes its subcategories.
        Assert.Equal(1, hebrew.GetProperty("productCount").GetInt32());
        Assert.Equal(1, Assert.Single(hebrew.GetProperty("children").EnumerateArray()).GetProperty("productCount").GetInt32());
    }

    [Fact]
    public async Task Only_an_administrator_may_change_categories()
    {
        await using var app = new AuthHarness(database);
        var customer = await app.NewCustomerAsync();
        var body = new { name = Text(Unique("Refused")) };

        var anonymous = await app.SendAsync(HttpMethod.Post, "admin/categories", body);
        var asCustomer = await app.SendAsync(HttpMethod.Post, "admin/categories", body, customer.AccessToken);
        var list = await app.SendAsync(HttpMethod.Get, "admin/categories", bearer: customer.AccessToken);

        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.Status);
        Assert.Equal(HttpStatusCode.Forbidden, asCustomer.Status);
        Assert.Equal(HttpStatusCode.Forbidden, list.Status);
    }

    private static string? FieldCode(Reply reply, string field) =>
        reply.Json.GetProperty("errors").GetProperty(field)[0].GetProperty("code").GetString();
}
