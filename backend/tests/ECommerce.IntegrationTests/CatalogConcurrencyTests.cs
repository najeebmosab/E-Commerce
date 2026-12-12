using System.Net;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

public class CatalogConcurrencyTests(TestDatabase database)
{
    [Fact]
    public async Task Many_writes_at_once_all_succeed_and_products_of_one_name_get_their_own_addresses()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var category = (await app.NewCategoryAsync(admin)).Id();
        var name = Unique("Same name");

        // Under serializable isolation these deadlocked until the retries ran out.
        var replies = await Task.WhenAll(Enumerable.Range(0, 60).Select(i => i % 2 == 0
            ? app.SendAsync(HttpMethod.Post, "admin/categories", new { name = Text(Unique("Shelf")) }, admin.AccessToken)
            : app.SendAsync(HttpMethod.Post, "admin/products", new { name = Text(name), categoryId = category }, admin.AccessToken)));

        Assert.All(replies, reply => Assert.Equal(HttpStatusCode.Created, reply.Status));
        var slugs = replies.Where(r => r.Json.TryGetProperty("slug", out _))
            .Select(r => r.Json.GetProperty("slug").GetString()).ToList();
        Assert.Equal(30, slugs.Distinct().Count());
    }
}
