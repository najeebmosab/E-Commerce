using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.AdministrationHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Store settings (FR-SET-01 to FR-SET-04, AC-SET-01 to AC-SET-03, AC-NTF-01) and the activity log (FR-LOG-01, AC-LOG-01).</summary>
public class SettingsAndActivityTests : IAsyncLifetime
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly TestDatabase _own = new();

    public async ValueTask InitializeAsync() => await _own.InitializeAsync();

    public async ValueTask DisposeAsync() => await _own.DisposeAsync();

    private static async Task<JsonElement> ReadAsync(AuthHarness app, Account admin) =>
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/settings", bearer: admin.AccessToken));

    /// <summary>The settings as they are, with the changes given, ready to send.</summary>
    private static Dictionary<string, object?> Edit(JsonElement current, params (string Name, object? Value)[] changes)
    {
        var body = current.EnumerateObject().ToDictionary(p => p.Name, p => (object?)p.Value.Clone());
        foreach (var (name, value) in changes)
        {
            body[name] = value;
        }

        return body;
    }

    private static Task<Reply> SaveAsync(AuthHarness app, Account admin, object body) =>
        app.SendAsync(HttpMethod.Put, "admin/settings", body, admin.AccessToken);

    [Fact]
    public async Task The_settings_are_the_approved_defaults_with_exactly_the_documented_fields()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();

        var settings = await ReadAsync(app, admin);

        Assert.Equal(
            ["address", "contactEmail", "contactPhone", "deliveryFee", "freeDeliveryThreshold", "lowStockThreshold", "notifyOrderCancelled",
                "notifyOrderConfirmed", "notifyOrderDelivered", "notifyOrderShipped", "rowVersion", "storeName", "taxRate"],
            settings.EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal));
        Assert.Equal((30m, 300m, 18m, 5), (settings.Money("deliveryFee"), settings.Money("freeDeliveryThreshold"), settings.Money("taxRate"), settings.GetProperty("lowStockThreshold").GetInt32()));
        Assert.All(["notifyOrderConfirmed", "notifyOrderShipped", "notifyOrderDelivered", "notifyOrderCancelled"], n => Assert.True(settings.GetProperty(n).GetBoolean()));
        Assert.Equal(HttpStatusCode.OK, (await app.SendAsync(HttpMethod.Get, "admin/settings", bearer: admin.AccessToken)).Status);
        foreach (var secret in new[] { "Server=", "Password", "Secret", "ConnectionString", "SigningKey", app.Api.GatewaySecret })
        {
            Assert.DoesNotContain(secret, settings.GetRawText(), StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public async Task A_change_is_saved_whole_returned_with_a_new_version_and_recorded_with_old_and_new_values()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var before = await ReadAsync(app, admin);

        var saved = Expect(HttpStatusCode.OK, await SaveAsync(app, admin, Edit(before,
            ("storeName", "  Corner Shop  "), ("deliveryFee", 12.5m), ("freeDeliveryThreshold", null), ("taxRate", 17m), ("lowStockThreshold", 8),
            ("notifyOrderShipped", false))));

        Assert.Equal(("Corner Shop", 12.5m, 17m, 8, false), (saved.Text("storeName"), saved.Money("deliveryFee"), saved.Money("taxRate"),
            saved.GetProperty("lowStockThreshold").GetInt32(), saved.GetProperty("notifyOrderShipped").GetBoolean()));
        Assert.Equal(JsonValueKind.Null, saved.GetProperty("freeDeliveryThreshold").ValueKind);
        Assert.NotEqual(before.Text("rowVersion"), saved.Text("rowVersion"));
        var reread = await ReadAsync(app, admin);
        Assert.Equal(saved.EnumerateObject().Select(p => p.Name + "=" + (p.Value.ValueKind == JsonValueKind.Number ? p.Value.GetDecimal().ToString("0.00") : p.Value.ToString())),
            reread.EnumerateObject().Select(p => p.Name + "=" + (p.Value.ValueKind == JsonValueKind.Number ? p.Value.GetDecimal().ToString("0.00") : p.Value.ToString())));
        Assert.Equal(before.Text("contactEmail"), saved.Text("contactEmail"));

        await using var db = app.Db();
        var entry = await db.AuditLogEntries.AsNoTracking().SingleAsync(e => e.Action == "settings.updated", Token);
        Assert.Equal(("StoreSettings", "1", ECommerce.Domain.Common.ActorType.Admin), (entry.TargetType, entry.TargetId, entry.ActorType));
        var changes = JsonDocument.Parse(entry.DetailsJson!).RootElement.GetProperty("changes");
        Assert.Equal(["deliveryFee", "freeDeliveryThreshold", "lowStockThreshold", "notifyOrderShipped", "storeName", "taxRate"],
            changes.EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal));
        Assert.Equal(30m, changes.GetProperty("deliveryFee").GetProperty("from").GetDecimal());
        Assert.Equal(12.5m, changes.GetProperty("deliveryFee").GetProperty("to").GetDecimal());
    }

    [Theory]
    [InlineData("deliveryFee", -1, "out_of_range")]
    [InlineData("deliveryFee", 1.005, "invalid_format")]
    [InlineData("freeDeliveryThreshold", -0.01, "out_of_range")]
    [InlineData("taxRate", 100.01, "out_of_range")]
    [InlineData("taxRate", -1, "out_of_range")]
    [InlineData("taxRate", 17.555, "invalid_format")]
    [InlineData("lowStockThreshold", -1, "out_of_range")]
    [InlineData("contactEmail", "not an email", "invalid_format")]
    [InlineData("contactEmail", "", "required")]
    [InlineData("storeName", "   ", "required")]
    [InlineData("contactPhone", "1234567890123456789012345678901", "too_long")]
    public async Task An_invalid_value_is_refused_by_field_and_nothing_is_saved(string field, object value, string code)
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var before = await ReadAsync(app, admin);

        var reply = await SaveAsync(app, admin, Edit(before, ("deliveryFee", 5m), (field, value is double d ? (decimal)d : value)));

        Assert.Equal((HttpStatusCode.BadRequest, "validation_failed"), (reply.Status, reply.Code));
        Assert.Contains(reply.Json.GetProperty("errors").GetProperty(field).EnumerateArray(), e => e.Text("code") == code);
        Assert.Equal(before.GetRawText(), (await ReadAsync(app, admin)).GetRawText());
    }

    [Fact]
    public async Task Too_long_text_a_fractional_threshold_and_a_missing_version_are_refused()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var before = await ReadAsync(app, admin);

        var cases = new object[]
        {
            Edit(before, ("storeName", new string('x', 101))),
            Edit(before, ("address", new string('x', 301))),
            Edit(before, ("contactEmail", new string('a', 251) + "@x.com")),
            Edit(before, ("lowStockThreshold", 5.5m)),
            Edit(before, ("rowVersion", null)),
            Edit(before, ("rowVersion", "not-a-version")),
            Edit(before, ("notifyOrderShipped", null)),
            Edit(before, ("taxRate", null)),
            Edit(before, ("deliveryFee", null)),
        };
        for (var i = 0; i < cases.Length; i++)
        {
            var reply = await SaveAsync(app, admin, cases[i]);
            Assert.True(reply.Status == HttpStatusCode.BadRequest, $"case {i}: {reply.Status} {reply.Body}");
        }

        Assert.Equal(before.GetRawText(), (await ReadAsync(app, admin)).GetRawText());
        await using var db = app.Db();
        Assert.False(await db.AuditLogEntries.AnyAsync(e => e.Action == "settings.updated", Token));
    }

    [Fact]
    public async Task A_stale_copy_is_a_conflict_and_two_saves_at_once_leave_exactly_one_winner()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var seen = await ReadAsync(app, admin);
        Expect(HttpStatusCode.OK, await SaveAsync(app, admin, Edit(seen, ("deliveryFee", 11m))));

        var stale = await SaveAsync(app, admin, Edit(seen, ("deliveryFee", 99m)));

        Assert.Equal((HttpStatusCode.Conflict, "concurrency_conflict"), (stale.Status, stale.Code));
        Assert.Equal(11m, (await ReadAsync(app, admin)).Money("deliveryFee"));

        var current = await ReadAsync(app, admin);
        var replies = await Task.WhenAll(Enumerable.Range(0, 2).Select(i => SaveAsync(app, admin, Edit(current, ("deliveryFee", 20m + i)))));
        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.Conflict], replies.Select(r => r.Status).Order());
    }

    [Fact]
    public async Task A_new_fee_threshold_and_tax_apply_to_the_next_quote_and_order_only()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var address = await app.NewAddressAsync(customer);
        var old = await app.OrderedAsync(customer, address);
        var oldNumber = old.Text("orderNumber");
        Assert.Equal((30m, 130m, 18m), (old.Money("deliveryFee"), old.Money("total"), old.Money("taxRate")));
        var invoiceBefore = (await app.SendAsync(HttpMethod.Get, $"orders/{oldNumber}/invoice", bearer: customer.AccessToken)).Json;

        var current = await ReadAsync(app, admin);
        Expect(HttpStatusCode.OK, await SaveAsync(app, admin, Edit(current,
            ("storeName", "New Name"), ("deliveryFee", 12.5m), ("freeDeliveryThreshold", 1000m), ("taxRate", 17m))));

        Expect(HttpStatusCode.OK, await app.AddAsync(customer, (await LastVariantAsync(app)), 1));
        var quote = await app.QuotedAsync(customer);
        Assert.Equal((12.5m, 112.5m, 17m), (quote.Money("deliveryFee"), quote.Money("total"), quote.Money("taxRate")));
        var fresh = await app.OrderedAsync(customer, address);
        Assert.Equal((12.5m, 17m), (fresh.Money("deliveryFee"), fresh.Money("taxRate")));

        // The order made before keeps what it was made with, and so does its invoice.
        var after = (await app.GetOrderAsync(customer, oldNumber)).Json;
        Assert.Equal((30m, 130m, 18m), (after.Money("deliveryFee"), after.Money("total"), after.Money("taxRate")));
        var invoiceAfter = (await app.SendAsync(HttpMethod.Get, $"orders/{oldNumber}/invoice", bearer: customer.AccessToken)).Json;
        Assert.Equal(invoiceBefore.GetRawText(), invoiceAfter.GetRawText());
        Assert.NotEqual("New Name", invoiceAfter.Text("sellerName"));
        var newInvoice = (await app.SendAsync(HttpMethod.Get, $"orders/{fresh.Text("orderNumber")}/invoice", bearer: customer.AccessToken)).Json;
        Assert.Equal("New Name", newInvoice.Text("sellerName"));
    }

    private static async Task<int> LastVariantAsync(AuthHarness app)
    {
        await using var db = app.Db();
        return await db.ProductVariants.OrderByDescending(v => v.Id).Select(v => v.Id).FirstAsync(Token);
    }

    [Fact]
    public async Task A_new_low_stock_threshold_is_used_by_the_inventory_page_at_once()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 9);
        string Inventory(JsonElement page) => page.GetProperty("lowStockThreshold").GetInt32().ToString();
        var before = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/inventory?filter=low&pageSize=100", bearer: admin.AccessToken));
        Assert.DoesNotContain(before.GetProperty("items").EnumerateArray(), r => r.GetProperty("variantId").GetInt32() == item.VariantId);

        Expect(HttpStatusCode.OK, await SaveAsync(app, admin, Edit(await ReadAsync(app, admin), ("lowStockThreshold", 9))));

        var after = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/inventory?filter=low&pageSize=100", bearer: admin.AccessToken));
        Assert.Equal("9", Inventory(after));
        Assert.Contains(after.GetProperty("items").EnumerateArray(), r => r.GetProperty("variantId").GetInt32() == item.VariantId);
    }

    [Fact]
    public async Task Each_notification_switch_controls_its_own_message_and_nothing_else()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        Expect(HttpStatusCode.OK, await SaveAsync(app, admin, Edit(await ReadAsync(app, admin), ("notifyOrderShipped", false), ("notifyOrderCancelled", false))));
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");
        await app.StatusSetAsync(admin, number, "Processing");
        await app.StatusSetAsync(admin, number, "Shipped");
        await app.StatusSetAsync(admin, number, "Delivered");

        var written = await app.WriteMessagesAsync(customer);

        Assert.Equal(2, written.Count);
        Assert.DoesNotContain(written, m => m.Subject.Contains("was shipped"));

        Expect(HttpStatusCode.OK, await SaveAsync(app, admin, Edit(await ReadAsync(app, admin), ("notifyOrderShipped", true), ("notifyOrderCancelled", true))));
        var (second, _) = await app.ShopperAsync(admin, price: 100m);
        var next = (await app.OrderedAsync(second, await app.NewAddressAsync(second))).Text("orderNumber");
        await app.StatusSetAsync(admin, next, "Processing");
        await app.StatusSetAsync(admin, next, "Shipped");
        var shipped = await app.WriteMessagesAsync(second);
        Assert.Contains(shipped, m => m.Subject.Contains("was shipped"));
    }

    [Fact]
    public async Task The_log_shows_what_administrators_and_the_application_did_newest_first_and_nothing_else()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var id = await IdOf(app, customer);
        Expect(HttpStatusCode.OK, await SaveAsync(app, admin, Edit(await ReadAsync(app, admin), ("deliveryFee", 9m))));
        await app.SendAsync(HttpMethod.Post, $"admin/customers/{id}/deactivate", bearer: admin.AccessToken);
        await using (var db = app.Db())
        {
            db.AuditLogEntries.Add(new ECommerce.Domain.Auditing.AuditLogEntry
            {
                ActorType = ECommerce.Domain.Common.ActorType.Anonymous, Action = "security.account_locked", TargetType = "User",
                TargetId = id.ToString(), CreatedAtUtc = DateTime.UtcNow, CorrelationId = "secret-correlation",
            });
            db.AuditLogEntries.Add(new ECommerce.Domain.Auditing.AuditLogEntry
            {
                ActorType = ECommerce.Domain.Common.ActorType.System, Action = "order.expired", TargetType = "Order", TargetId = "7",
                DetailsJson = "{\"reason\":\"unpaid\"}", CreatedAtUtc = DateTime.UtcNow.AddMinutes(1),
            });
            await db.SaveChangesAsync(Token);
        }

        var page = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/activity-log", bearer: admin.AccessToken));
        var items = page.GetProperty("items").EnumerateArray().ToList();

        Assert.Equal(["order.expired", "customer.deactivated", "settings.updated"], items.Select(i => i.Text("action")));
        Assert.Equal(["System", "Admin", "Admin"], items.Select(i => i.Text("actorType")));
        Assert.Equal(JsonValueKind.Null, items[0].GetProperty("actorName").ValueKind.Equals(JsonValueKind.Undefined) ? JsonValueKind.Null : items[0].GetProperty("actorName").ValueKind);
        Assert.Equal("Test Admin", items[1].Text("actorName"));
        Assert.Equal("unpaid", items[0].GetProperty("details").GetProperty("reason").GetString());
        Assert.Equal((3, 1), (page.GetProperty("totalItems").GetInt32(), page.GetProperty("totalPages").GetInt32()));
        Assert.DoesNotContain("secret-correlation", page.GetRawText());
        Assert.DoesNotContain("correlation", page.GetRawText(), StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(customer.Email, page.GetRawText());
        Assert.DoesNotContain("security.account_locked", page.GetRawText());

        var second = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/activity-log?page=2&pageSize=2", bearer: admin.AccessToken));
        Assert.Equal(["settings.updated"], second.GetProperty("items").EnumerateArray().Select(i => i.Text("action")));
        Assert.Equal(HttpStatusCode.BadRequest, (await app.SendAsync(HttpMethod.Get, "admin/activity-log?pageSize=101", bearer: admin.AccessToken)).Status);
    }

    private static async Task<Guid> IdOf(AuthHarness app, Account account)
    {
        await using var db = app.Db();
        return await db.Users.Where(u => u.Email == account.Email).Select(u => u.Id).SingleAsync(Token);
    }

    [Theory]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    [InlineData("PATCH")]
    public async Task The_log_cannot_be_changed_through_the_api(string method)
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();

        var reply = await app.SendAsync(new HttpMethod(method), "admin/activity-log", new { }, admin.AccessToken);

        Assert.Contains(reply.Status, new[] { HttpStatusCode.MethodNotAllowed, HttpStatusCode.NotFound });
    }

    [Theory]
    [InlineData("GET", "admin/dashboard")]
    [InlineData("GET", "admin/dashboard/sales")]
    [InlineData("GET", "admin/customers")]
    [InlineData("GET", "admin/customers/00000000-0000-0000-0000-000000000001")]
    [InlineData("POST", "admin/customers/00000000-0000-0000-0000-000000000001/deactivate")]
    [InlineData("POST", "admin/customers/00000000-0000-0000-0000-000000000001/reactivate")]
    [InlineData("GET", "admin/settings")]
    [InlineData("PUT", "admin/settings")]
    [InlineData("GET", "admin/activity-log")]
    public async Task Only_an_administrator_may_call_any_of_them(string method, string path)
    {
        await using var app = new AuthHarness(_own);
        var customer = await app.NewCustomerAsync();
        var http = new HttpMethod(method);
        object? body = method == "PUT" ? new { } : null;

        var anonymous = await app.SendAsync(http, path, body);
        var asCustomer = await app.SendAsync(http, path, body, customer.AccessToken);

        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.Status);
        Assert.Equal(HttpStatusCode.Forbidden, asCustomer.Status);
        if (method == "GET")
        {
            var admin = await app.NewAdminAsync();
            var allowed = await app.SendAsync(http, path.Replace("00000000-0000-0000-0000-000000000001", Guid.NewGuid().ToString()), bearer: admin.AccessToken);
            Assert.Contains("no-store", allowed.Message.Headers.CacheControl?.ToString() ?? "");
        }
    }
}
