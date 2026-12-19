using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.AdministrationHarness;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Customer administration (FR-USR-04, BR-USR-05, T10, AC-USR-04, AC-USR-07).</summary>
public class CustomerAdminTests : IAsyncLifetime
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly TestDatabase _own = new();

    public async ValueTask InitializeAsync() => await _own.InitializeAsync();

    public async ValueTask DisposeAsync() => await _own.DisposeAsync();

    private static async Task<Guid> IdOfAsync(AuthHarness app, Account account)
    {
        await using var db = app.Db();
        return await db.Users.Where(u => u.Email == account.Email).Select(u => u.Id).SingleAsync(Token);
    }

    private static Task<Reply> GetAsync(AuthHarness app, Account admin, string path) =>
        app.SendAsync(HttpMethod.Get, "admin/customers" + path, bearer: admin.AccessToken);

    private static Task<Reply> ActAsync(AuthHarness app, Account admin, Guid id, string action) =>
        app.SendAsync(HttpMethod.Post, $"admin/customers/{id}/{action}", bearer: admin.AccessToken);

    [Fact]
    public async Task The_list_has_only_customers_newest_first_with_search_status_and_paging()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var first = await app.NewCustomerAsync();
        var second = await app.NewCustomerAsync();
        var third = await app.NewCustomerAsync();
        var secondId = await IdOfAsync(app, second);
        await ActAsync(app, admin, secondId, "deactivate");
        var (buyer, _) = await app.PlaceAsync(admin, 10m);

        var all = Expect(HttpStatusCode.OK, await GetAsync(app, admin, ""));
        var emails = all.GetProperty("items").EnumerateArray().Select(c => c.Text("email")).ToList();

        Assert.DoesNotContain(admin.Email, emails);
        Assert.Equal([buyer.Email, third.Email, second.Email, first.Email], emails.Take(4));
        Assert.Equal((1, 20), (all.GetProperty("page").GetInt32(), all.GetProperty("pageSize").GetInt32()));

        var found = Expect(HttpStatusCode.OK, await GetAsync(app, admin, "?q=" + Uri.EscapeDataString(second.Email[..12])));
        Assert.Equal([second.Email], found.GetProperty("items").EnumerateArray().Select(c => c.Text("email")));
        var inactive = Expect(HttpStatusCode.OK, await GetAsync(app, admin, "?status=inactive"));
        Assert.Equal([second.Email], inactive.GetProperty("items").EnumerateArray().Select(c => c.Text("email")));
        var active = Expect(HttpStatusCode.OK, await GetAsync(app, admin, "?status=active"));
        Assert.DoesNotContain(active.GetProperty("items").EnumerateArray(), c => c.Text("email") == second.Email);
        Assert.Equal(4, all.GetProperty("totalItems").GetInt32());   // the three and the one who ordered

        var page = Expect(HttpStatusCode.OK, await GetAsync(app, admin, "?page=2&pageSize=3"));
        Assert.Equal((4, 2, 1), (page.GetProperty("totalItems").GetInt32(), page.GetProperty("totalPages").GetInt32(), page.GetProperty("items").GetArrayLength()));
        Assert.Equal(1, all.GetProperty("items").EnumerateArray().Single(c => c.GetProperty("orderCount").GetInt32() > 0).GetProperty("orderCount").GetInt32());

        foreach (var bad in new[] { "?pageSize=101", "?pageSize=0", "?page=0", "?status=other", "?q=" + new string('a', 101) })
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await GetAsync(app, admin, bad)).Status);
        }
    }

    [Fact]
    public async Task A_customer_is_read_with_the_orders_and_no_credential_of_any_kind()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var (customer, number) = await app.PlaceAsync(admin, 25m);
        var id = await IdOfAsync(app, customer);

        var reply = await GetAsync(app, admin, "/" + id);
        var read = Expect(HttpStatusCode.OK, reply);

        Assert.Equal((customer.Email, true, 1), (read.GetProperty("customer").Text("email"), read.GetProperty("customer").GetProperty("isActive").GetBoolean(),
            read.GetProperty("customer").GetProperty("orderCount").GetInt32()));
        Assert.Equal([number], read.GetProperty("recentOrders").EnumerateArray().Select(o => o.Text("orderNumber")));
        await using var db = app.Db();
        var user = await db.Users.AsNoTracking().SingleAsync(u => u.Id == id, Token);
        var listed = (await GetAsync(app, admin, "")).Body;
        foreach (var body in new[] { reply.Body, listed })
        {
            foreach (var forbidden in new[] { user.PasswordHash!, user.SecurityStamp!, user.ConcurrencyStamp!, "passwordHash", "securityStamp", "concurrencyStamp",
                "accessFailed", "lockout", "token", "refresh", "session", "normalizedEmail", customer.AccessToken, customer.RefreshToken })
            {
                Assert.DoesNotContain(forbidden, body, StringComparison.OrdinalIgnoreCase);
            }
        }
    }

    [Fact]
    public async Task The_recent_orders_are_the_latest_ten()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, 5m, quantity: 1, stock: 100);
        var address = await app.NewAddressAsync(customer);
        var numbers = new List<string>();
        for (var i = 0; i < 12; i++)
        {
            if (i > 0)
            {
                Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, 1));
            }

            numbers.Add((await app.OrderedAsync(customer, address)).Text("orderNumber"));
        }

        var read = Expect(HttpStatusCode.OK, await GetAsync(app, admin, "/" + await IdOfAsync(app, customer)));

        Assert.Equal(12, read.GetProperty("customer").GetProperty("orderCount").GetInt32());
        Assert.Equal(Enumerable.Reverse(numbers).Take(10), read.GetProperty("recentOrders").EnumerateArray().Select(o => o.Text("orderNumber")));
    }

    private static async Task<int> LastVariantAsync(AuthHarness app)
    {
        await using var db = app.Db();
        return await db.ProductVariants.OrderByDescending(v => v.Id).Select(v => v.Id).FirstAsync(Token);
    }

    [Fact]
    public async Task An_administrator_and_an_unknown_id_are_not_customers()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var adminId = await IdOfAsync(app, admin);

        foreach (var id in new[] { adminId, Guid.NewGuid() })
        {
            Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(app, admin, "/" + id)).Status);
            Assert.Equal(HttpStatusCode.NotFound, (await ActAsync(app, admin, id, "deactivate")).Status);
            Assert.Equal(HttpStatusCode.NotFound, (await ActAsync(app, admin, id, "reactivate")).Status);
        }

        // Still signed in, still active: nothing happened to the administrator.
        Assert.Equal(HttpStatusCode.OK, (await app.MeAsync(admin.AccessToken)).Status);
        await using var db = app.Db();
        Assert.True(await db.Users.Where(u => u.Id == adminId).Select(u => u.IsActive).SingleAsync(Token));
        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(app, admin, "/not-a-guid")).Status);
    }

    [Fact]
    public async Task Deactivating_ends_every_session_at_once_and_reactivating_asks_for_a_new_sign_in()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var other = await app.LoginAsync(customer.Email);
        var id = await IdOfAsync(app, customer);
        Assert.Equal(HttpStatusCode.OK, (await app.MeAsync(customer.AccessToken)).Status);

        var done = Expect(HttpStatusCode.OK, await ActAsync(app, admin, id, "deactivate"));

        Assert.False(done.GetProperty("customer").GetProperty("isActive").GetBoolean());
        Assert.NotEqual(JsonValueKind.Null, done.GetProperty("customer").GetProperty("deactivatedAt").ValueKind);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.MeAsync(customer.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.MeAsync(other.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.RefreshAsync(customer.RefreshToken)).Status);
        var login = await app.LoginAsync(customer.Email);
        Assert.Equal((HttpStatusCode.Forbidden, "account_deactivated"), (login.Status, login.Code));
        await using (var db = app.Db())
        {
            Assert.Equal(0, await db.AuthSessions.CountAsync(s => s.UserId == id && s.RevokedAtUtc == null, Token));
        }

        var back = Expect(HttpStatusCode.OK, await ActAsync(app, admin, id, "reactivate"));
        Assert.True(back.GetProperty("customer").GetProperty("isActive").GetBoolean());
        Assert.Equal(JsonValueKind.Null, back.GetProperty("customer").GetProperty("deactivatedAt").ValueKind);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.MeAsync(customer.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.OK, (await app.LoginAsync(customer.Email)).Status);
    }

    [Fact]
    public async Task A_deactivated_customer_places_no_order_and_the_orders_already_placed_carry_on()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var (customer, number) = await app.PlaceAsync(admin, 25m);
        var id = await IdOfAsync(app, customer);
        var address = await app.NewAddressAsync(customer);
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, await LastVariantAsync(app), 1));
        var quote = await app.QuotedAsync(customer);
        await ActAsync(app, admin, id, "deactivate");

        var attempt = await app.PlaceAsync(customer, address, quote.Money("total"));

        Assert.Equal(HttpStatusCode.Unauthorized, attempt.Status);
        await using var db = app.Db();
        Assert.Equal(1, await db.Orders.CountAsync(o => o.CustomerId == id, Token));
        var view = await app.AdminViewAsync(admin, number);
        Assert.Equal("Confirmed", view.GetProperty("order").Status());
        await app.StatusSetAsync(admin, number, "Processing");
    }

    [Fact]
    public async Task Doing_it_again_changes_and_records_nothing_even_twenty_at_once()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var id = await IdOfAsync(app, customer);

        var replies = await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => ActAsync(app, admin, id, "deactivate")));
        var again = await ActAsync(app, admin, id, "deactivate");
        var reactivated = await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => ActAsync(app, admin, id, "reactivate")));

        Assert.All(replies.Append(again).Concat(reactivated), r => Assert.Equal(HttpStatusCode.OK, r.Status));
        await using var db = app.Db();
        var entries = await db.AuditLogEntries.Where(e => e.TargetType == "User" && e.TargetId == id.ToString()).Select(e => e.Action).ToListAsync(Token);
        Assert.Equal(["customer.deactivated", "customer.reactivated"], entries.Order());
    }

    [Fact]
    public async Task The_audit_entry_names_the_administrator_and_the_customers_id_only()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var id = await IdOfAsync(app, customer);

        await ActAsync(app, admin, id, "deactivate");

        await using var db = app.Db();
        var entry = await db.AuditLogEntries.AsNoTracking().SingleAsync(e => e.Action == "customer.deactivated", Token);
        Assert.Equal((ECommerce.Domain.Common.ActorType.Admin, "User", id.ToString(), null), (entry.ActorType, entry.TargetType, entry.TargetId, entry.DetailsJson));
        Assert.Equal(await IdOfAsync(app, admin), entry.ActorUserId);
        Assert.DoesNotContain(customer.Email, entry.TargetId + entry.DetailsJson + entry.Action);
    }
}
