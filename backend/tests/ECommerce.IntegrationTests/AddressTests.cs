using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>The address book (FR-USR-03, BR-CHK-02, AC-USR-03).</summary>
public class AddressTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static object Body(string label = "Home", bool? isDefault = null, string? postalCode = null) => new
    {
        label,
        recipientName = "Test Customer",
        phone = "+972 50 000 0000",
        city = "Haifa",
        street = "HaNamal 12",
        building = "3",
        postalCode,
        notes = (string?)null,
        isDefault,
    };

    private static async Task<JsonElement> AddAsync(AuthHarness app, Account customer, string label, bool? isDefault = null) =>
        Expect(HttpStatusCode.Created, await app.SendAsync(
            HttpMethod.Post, "me/addresses", Body(label, isDefault), customer.AccessToken));

    /// <summary>Label and whether it is the default, as listed.</summary>
    private static async Task<(string, bool)[]> BookAsync(AuthHarness app, Account customer) =>
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "me/addresses", bearer: customer.AccessToken))
            .GetProperty("items").EnumerateArray()
            .Select(a => (a.Text("label"), a.GetProperty("isDefault").GetBoolean())).ToArray();

    [Fact]
    public async Task A_customer_adds_edits_deletes_and_chooses_a_default()
    {
        await using var app = new AuthHarness(database);
        var customer = await app.NewCustomerAsync();

        var home = await AddAsync(app, customer, "  Home  ");
        var work = await AddAsync(app, customer, "Work");
        // The first is the default without asking.
        Assert.Equal([("Home", true), ("Work", false)], await BookAsync(app, customer));

        var edited = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"me/addresses/{work.Id()}",
            Body("Office", postalCode: "  "), customer.AccessToken));
        Assert.Equal("Office", edited.Text("label"));
        Assert.Equal(JsonValueKind.Null, edited.GetProperty("postalCode").ValueKind);

        var chosen = await app.SendAsync(
            HttpMethod.Put, $"me/addresses/{work.Id()}/default", bearer: customer.AccessToken);
        var again = await app.SendAsync(
            HttpMethod.Put, $"me/addresses/{work.Id()}/default", bearer: customer.AccessToken);
        Assert.Equal((HttpStatusCode.NoContent, HttpStatusCode.NoContent), (chosen.Status, again.Status));
        Assert.Equal([("Office", true), ("Home", false)], await BookAsync(app, customer));

        // Saying "not the default" leaves the choice as it is.
        Expect(HttpStatusCode.OK, await app.SendAsync(
            HttpMethod.Put, $"me/addresses/{work.Id()}", Body("Office", isDefault: false), customer.AccessToken));
        Assert.Equal([("Office", true), ("Home", false)], await BookAsync(app, customer));

        await AddAsync(app, customer, "Parents", isDefault: true);
        Assert.Equal([("Parents", true), ("Home", false), ("Office", false)], await BookAsync(app, customer));

        var parents = Expect(HttpStatusCode.OK,
                await app.SendAsync(HttpMethod.Get, "me/addresses", bearer: customer.AccessToken))
            .GetProperty("items")[0].Id();
        Expect(HttpStatusCode.NoContent, await app.SendAsync(
            HttpMethod.Delete, $"me/addresses/{parents}", bearer: customer.AccessToken));
        // The oldest of those left takes over.
        Assert.Equal([("Home", true), ("Office", false)], await BookAsync(app, customer));
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(
            HttpMethod.Delete, $"me/addresses/{parents}", bearer: customer.AccessToken)).Status);
        Assert.True(home.GetProperty("isDefault").GetBoolean());
    }

    [Fact]
    public async Task Required_fields_and_lengths_are_checked()
    {
        await using var app = new AuthHarness(database);
        var customer = await app.NewCustomerAsync();

        var empty = await app.SendAsync(HttpMethod.Post, "me/addresses",
            new { label = "   ", city = new string('x', 81) }, customer.AccessToken);
        var owned = await app.SendAsync(HttpMethod.Post, "me/addresses",
            new { label = "Home", userId = Guid.NewGuid() }, customer.AccessToken);

        Assert.Equal(HttpStatusCode.BadRequest, empty.Status);
        var errors = empty.Json.GetProperty("errors");
        foreach (var field in new[] { "label", "recipientName", "phone", "street", "building" })
        {
            Assert.Equal("required", errors.GetProperty(field)[0].Text("code"));
        }

        Assert.Equal("too_long", errors.GetProperty("city")[0].Text("code"));
        Assert.Equal(HttpStatusCode.BadRequest, owned.Status);
        Assert.Empty(await BookAsync(app, customer));
    }

    [Fact]
    public async Task Another_customers_address_does_not_exist_and_administrators_have_none()
    {
        await using var app = new AuthHarness(database);
        var owner = await app.NewCustomerAsync();
        var other = await app.NewCustomerAsync();
        var admin = await app.NewAdminAsync();
        var address = (await AddAsync(app, owner, "Home")).Id();

        Assert.Empty(await BookAsync(app, other));
        foreach (var (method, path, body) in new (HttpMethod, string, object?)[]
        {
            (HttpMethod.Put, $"me/addresses/{address}", Body("Mine now")),
            (HttpMethod.Delete, $"me/addresses/{address}", null),
            (HttpMethod.Put, $"me/addresses/{address}/default", null),
        })
        {
            var reply = await app.SendAsync(method, path, body, other.AccessToken);
            Assert.Equal((HttpStatusCode.NotFound, "not_found"), (reply.Status, reply.Code));
            Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(method, path, body)).Status);
            Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(method, path, body, admin.AccessToken)).Status);
        }

        Assert.Equal(HttpStatusCode.Forbidden,
            (await app.SendAsync(HttpMethod.Get, "me/addresses", bearer: admin.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await app.SendAsync(HttpMethod.Post, "me/addresses", Body(), admin.AccessToken)).Status);
        Assert.Equal([("Home", true)], await BookAsync(app, owner));
    }

    [Fact]
    public async Task Ten_is_the_most_and_there_is_one_default_under_parallel_requests()
    {
        await using var app = new AuthHarness(database);
        var customer = await app.NewCustomerAsync();

        var replies = await Task.WhenAll(Enumerable.Range(0, 14).Select(i => app.SendAsync(
            HttpMethod.Post, "me/addresses", Body($"A{i}", isDefault: true), customer.AccessToken)));

        Assert.Equal(10, replies.Count(r => r.Status == HttpStatusCode.Created));
        Assert.All(replies.Where(r => r.Status != HttpStatusCode.Created),
            r => Assert.Equal((HttpStatusCode.BadRequest, "validation_failed"), (r.Status, r.Code)));
        var book = await BookAsync(app, customer);
        Assert.Equal(10, book.Length);
        Assert.Single(book, a => a.Item2);

        var ids = Expect(HttpStatusCode.OK,
                await app.SendAsync(HttpMethod.Get, "me/addresses", bearer: customer.AccessToken))
            .GetProperty("items").EnumerateArray().Select(a => a.Id()).ToList();
        var chosen = await Task.WhenAll(ids.Select(id => app.SendAsync(
            HttpMethod.Put, $"me/addresses/{id}/default", bearer: customer.AccessToken)));
        Assert.All(chosen, r => Assert.Equal(HttpStatusCode.NoContent, r.Status));
        Assert.Single(await BookAsync(app, customer), a => a.Item2);

        await using var db = app.Db();
        var userId = await db.Users.Where(u => u.Email == customer.Email).Select(u => u.Id).SingleAsync(Token);
        Assert.Equal(1, await db.CustomerAddresses.CountAsync(a => a.UserId == userId && a.IsDefault, Token));
    }
}
