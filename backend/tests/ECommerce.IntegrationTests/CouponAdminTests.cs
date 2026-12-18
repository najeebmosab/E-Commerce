using System.Net;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;

namespace ECommerce.IntegrationTests;

/// <summary>An administrator's coupons (FR-PRC-02, FR-PRC-03, BR-PRC-03, BR-PRC-04, BR-ORD-05).</summary>
public class CouponAdminTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static Task<Reply> PutAsync(AuthHarness app, Account admin, int id, object body) =>
        app.SendAsync(HttpMethod.Put, $"admin/coupons/{id}", body, admin.AccessToken);

    [Fact]
    public async Task A_coupon_is_created_listed_and_read_back_with_its_state()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var code = NewCode();

        var created = await app.NewCouponAsync(admin, code, "Fixed", 25.5m, minSubtotal: 100m, usageLimit: 10);

        Assert.Equal((code, "Fixed", 25.5m, 100m, 10, 0, true, "active"),
            (created.Text("code"), created.Text("type"), created.Money("value"), created.Money("minSubtotal"),
                created.GetProperty("usageLimit").GetInt32(), created.GetProperty("redeemedCount").GetInt32(),
                created.GetProperty("isActive").GetBoolean(), created.Text("state")));
        Assert.False(string.IsNullOrEmpty(created.Version()));
        var read = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, $"admin/coupons/{created.Id()}", bearer: admin.AccessToken));
        Assert.Equal(created.Version(), read.Version());
        var list = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/coupons?page=1&pageSize=5", bearer: admin.AccessToken));
        Assert.Contains(list.GetProperty("items").EnumerateArray(), c => c.Id() == created.Id());
        Assert.Equal((1, 5), (list.GetProperty("page").GetInt32(), list.GetProperty("pageSize").GetInt32()));
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(HttpMethod.Get, "admin/coupons/999999", bearer: admin.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await app.SendAsync(HttpMethod.Get, "admin/coupons?pageSize=101", bearer: admin.AccessToken)).Status);
    }

    [Fact]
    public async Task The_state_follows_the_dates_the_switch_and_the_use()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var now = DateTime.UtcNow;

        var scheduled = await app.NewCouponAsync(admin, startsAt: now.AddDays(1), endsAt: now.AddDays(2));
        var expired = await app.NewCouponAsync(admin, startsAt: now.AddDays(-2), endsAt: now.AddDays(-1));
        var inactive = await app.NewCouponAsync(admin, isActive: false);
        var exhausted = await app.NewCouponAsync(admin, usageLimit: 2);
        await app.SetRedeemedAsync(exhausted.Id(), 2);

        async Task<string> Fetch(int id) =>
            Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, $"admin/coupons/{id}", bearer: admin.AccessToken)).Text("state");
        Assert.Equal(["scheduled", "expired", "inactive", "exhausted"],
            [await Fetch(scheduled.Id()), await Fetch(expired.Id()), await Fetch(inactive.Id()), await Fetch(exhausted.Id())]);
    }

    [Fact]
    public async Task Codes_are_unique_whatever_their_case()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var code = NewCode();
        await app.NewCouponAsync(admin, code);

        var again = await app.SendAsync(HttpMethod.Post, "admin/coupons", CouponBody(code.ToLowerInvariant()), admin.AccessToken);

        Assert.Equal((HttpStatusCode.Conflict, "duplicate_code"), (again.Status, again.Code));
        var other = await app.NewCouponAsync(admin);
        var rename = await PutAsync(app, admin, other.Id(), CouponBody(code, rowVersion: other.Version()));
        Assert.Equal((HttpStatusCode.Conflict, "duplicate_code"), (rename.Status, rename.Code));
    }

    [Fact]
    public async Task Invalid_coupons_are_refused_field_by_field()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var now = DateTime.UtcNow;
        var cases = new (object Body, string Field)[]
        {
            (CouponBody(NewCode(), "Percent", 101m), "value"),
            (CouponBody(NewCode(), "Percent", 0.5m), "value"),
            (CouponBody(NewCode(), "Fixed", 0m), "value"),
            (CouponBody(NewCode(), "Percent", 10.123m), "value"),
            (CouponBody(NewCode(), minSubtotal: -1m), "minSubtotal"),
            (CouponBody(NewCode(), usageLimit: 0), "usageLimit"),
            (CouponBody(NewCode(), startsAt: now, endsAt: now), "endsAt"),
            (CouponBody(NewCode(), startsAt: now, endsAt: now.AddDays(-1)), "endsAt"),
            (CouponBody("   "), "code"),
            (CouponBody(new string('A', 33)), "code"),
            (CouponBody("HAS SPACE"), "code"),
            (CouponBody("<script>"), "code"),
            (new { code = NewCode(), type = "Weird", value = 5, startsAt = now, endsAt = now.AddDays(1), isActive = true }, "body"),
            (new { code = NewCode(), type = "Fixed", value = 5, startsAt = now, endsAt = now.AddDays(1) }, "isActive"),
            (new { code = NewCode(), type = "Fixed", value = 5, startsAt = now, endsAt = now.AddDays(1), isActive = true, redeemedCount = 9 }, "body"),
        };

        foreach (var (body, field) in cases)
        {
            var reply = await app.SendAsync(HttpMethod.Post, "admin/coupons", body, admin.AccessToken);
            Assert.True(reply.Status == HttpStatusCode.BadRequest, $"{field}: {reply.Status} {reply.Body}");
            Assert.Equal("validation_failed", reply.Code);
            Assert.True(reply.Json.GetProperty("errors").TryGetProperty(field, out _), $"{field} missing in {reply.Body}");
        }
    }

    [Fact]
    public async Task A_coupon_is_edited_and_switched_off_with_its_version()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var created = await app.NewCouponAsync(admin, value: 10m);
        var code = created.Text("code");

        var edited = Expect(HttpStatusCode.OK, await PutAsync(app, admin, created.Id(),
            CouponBody(code, "Fixed", 7m, 50m, 3, isActive: false, rowVersion: created.Version())));

        Assert.Equal(("Fixed", 7m, "inactive"), (edited.Text("type"), edited.Money("value"), edited.Text("state")));
        Assert.NotEqual(created.Version(), edited.Version());
        // The old version is stale now, and nothing changes.
        var stale = await PutAsync(app, admin, created.Id(), CouponBody(code, rowVersion: created.Version()));
        Assert.Equal((HttpStatusCode.Conflict, "concurrency_conflict"), (stale.Status, stale.Code));
        var missing = await PutAsync(app, admin, created.Id(), CouponBody(code));
        Assert.Equal(HttpStatusCode.BadRequest, missing.Status);
        Assert.Equal(HttpStatusCode.NotFound, (await PutAsync(app, admin, 999999, CouponBody(code, rowVersion: edited.Version()))).Status);
        await using var db = app.Db();
        Assert.False(await db.Coupons.Where(c => c.Id == created.Id()).Select(c => c.IsActive).SingleAsync(Token));
    }

    [Fact]
    public async Task A_used_coupon_keeps_its_code_and_its_limit_stays_above_its_use()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var created = await app.NewCouponAsync(admin, usageLimit: 10);
        await app.SetRedeemedAsync(created.Id(), 4);
        var current = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, $"admin/coupons/{created.Id()}", bearer: admin.AccessToken));
        var code = current.Text("code");

        var renamed = await PutAsync(app, admin, created.Id(), CouponBody(NewCode(), usageLimit: 10, rowVersion: current.Version()));
        Assert.Equal(HttpStatusCode.BadRequest, renamed.Status);
        Assert.True(renamed.Json.GetProperty("errors").TryGetProperty("code", out _));

        var tooLow = await PutAsync(app, admin, created.Id(), CouponBody(code, usageLimit: 3, rowVersion: current.Version()));
        Assert.Equal((HttpStatusCode.UnprocessableEntity, "usage_limit_below_redeemed"), (tooLow.Status, tooLow.Code));

        // The same code in another case is the same code; the limit may drop to exactly the use.
        var fine = Expect(HttpStatusCode.OK, await PutAsync(app, admin, created.Id(),
            CouponBody(code.ToLowerInvariant().ToUpperInvariant(), usageLimit: 4, rowVersion: current.Version())));
        Assert.Equal(("exhausted", 4), (fine.Text("state"), fine.GetProperty("redeemedCount").GetInt32()));
    }

    [Fact]
    public async Task Only_administrators_manage_coupons_and_each_change_is_audited()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Get, "admin/coupons")).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Get, "admin/coupons", bearer: customer.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Post, "admin/coupons", CouponBody(NewCode()), customer.AccessToken)).Status);

        var created = await app.NewCouponAsync(admin);
        Expect(HttpStatusCode.OK, await PutAsync(app, admin, created.Id(), CouponBody(created.Text("code"), value: 12m, rowVersion: created.Version())));
        await using var db = app.Db();
        var actions = await db.AuditLogEntries.Where(a => a.TargetType == "Coupon" && a.TargetId == created.Id().ToString())
            .OrderBy(a => a.Id).Select(a => a.Action).ToListAsync(Token);
        Assert.Equal(["coupon.created", "coupon.updated"], actions);
    }

}
