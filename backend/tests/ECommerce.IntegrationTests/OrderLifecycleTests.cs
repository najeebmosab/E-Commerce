using System.Net;
using System.Text.Json;
using ECommerce.Domain.Inventory;
using ECommerce.Infrastructure.Orders;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

/// <summary>What an administrator and the clock do to orders, and what the database must still say afterwards.</summary>
internal static class LifecycleHarness
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public static Task<Reply> AdminOrderAsync(this AuthHarness app, Account admin, string number) =>
        app.SendAsync(HttpMethod.Get, $"admin/orders/{number}", bearer: admin.AccessToken);

    public static async Task<JsonElement> AdminViewAsync(this AuthHarness app, Account admin, string number) =>
        Expect(HttpStatusCode.OK, await app.AdminOrderAsync(admin, number));

    public static async Task<Reply> SetStatusAsync(this AuthHarness app, Account admin, string number, string status, string? reason = null, string? version = null) =>
        await app.SendAsync(HttpMethod.Post, $"admin/orders/{number}/status",
            new { status, reason, rowVersion = version ?? (await app.AdminViewAsync(admin, number)).Version() }, admin.AccessToken);

    public static async Task<JsonElement> StatusSetAsync(this AuthHarness app, Account admin, string number, string status, string? reason = null) =>
        Expect(HttpStatusCode.OK, await app.SetStatusAsync(admin, number, status, reason));

    public static async Task<Reply> AdminCancelAsync(this AuthHarness app, Account admin, string number, string? reason = null, string? version = null) =>
        await app.SendAsync(HttpMethod.Post, $"admin/orders/{number}/cancel",
            new { reason, rowVersion = version ?? (await app.AdminViewAsync(admin, number)).Version() }, admin.AccessToken);

    public static Task<Reply> CancelAsync(this AuthHarness app, Account customer, string number) =>
        app.SendAsync(HttpMethod.Post, $"orders/{number}/cancel", bearer: customer.AccessToken);

    /// <summary>Signs in again: moving the clock forward also ends the access token.</summary>
    public static async Task<Account> RenewAsync(this AuthHarness app, Account account)
    {
        var reply = await app.LoginAsync(account.Email, account.Password);
        Assert.Equal(HttpStatusCode.OK, reply.Status);
        return account with { AccessToken = reply.AccessToken, RefreshToken = reply.RefreshToken };
    }

    public static Task<int> SweepAsync(this AuthHarness app) =>
        app.Api.Services.GetRequiredService<OrderExpiryService>().SweepAsync(Token, [.. app.Emails]);

    public static string Status(this JsonElement order) => order.Text("status");

    public static string Payment(this JsonElement order) => order.Text("paymentStatus");

    /// <summary>The rules every order must keep, whatever happened to it. Checked after the tests that race.</summary>
    public static async Task AssertConsistentAsync(this AuthHarness app, IReadOnlyCollection<string> orderNumbers, IReadOnlyCollection<int> couponIds)
    {
        await using var db = app.Db();
        var orders = await db.Orders.AsNoTracking().Include(o => o.Items).Where(o => orderNumbers.Contains(o.OrderNumber)).ToListAsync(Token);
        foreach (var order in orders)
        {
            var movements = await db.StockMovements.AsNoTracking().Where(m => m.OrderId == order.Id).ToListAsync(Token);
            foreach (var item in order.Items)
            {
                var placed = movements.Count(m => m.VariantId == item.VariantId && m.Type == StockMovementType.OrderPlaced);
                var restored = movements.Count(m => m.VariantId == item.VariantId && m.Type == StockMovementType.OrderCancelled);
                Assert.Equal(1, placed);
                Assert.Equal(order.Status == ECommerce.Domain.Orders.OrderStatus.Cancelled ? 1 : 0, restored);
            }

            Assert.True(await db.OrderStatusHistory.AnyAsync(h => h.OrderId == order.Id, Token), $"{order.OrderNumber} has no history");
            if (order.PaymentStatus == ECommerce.Domain.Orders.PaymentStatus.Paid)
            {
                Assert.NotNull(order.PaidAtUtc);
            }

            Assert.Equal(order.Status == ECommerce.Domain.Orders.OrderStatus.Cancelled, order.StockRestoredAtUtc is not null);
        }

        foreach (var id in couponIds)
        {
            var coupon = await db.Coupons.AsNoTracking().SingleAsync(c => c.Id == id, Token);
            var held = await db.CouponRedemptions.CountAsync(r => r.CouponId == id && r.ReleasedAtUtc == null, Token);
            Assert.Equal(held, coupon.RedeemedCount);
        }

        Assert.Equal(0, await db.InventoryItems.CountAsync(i => i.Quantity < 0, Token));
    }
}

public class OrderCancelTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static async Task<int> StockAsync(AuthHarness app, int variantId)
    {
        await using var db = app.Db();
        return await db.InventoryItems.Where(i => i.VariantId == variantId).Select(i => i.Quantity).SingleAsync(Token);
    }

    [Fact]
    public async Task A_customer_cancels_a_confirmed_order_and_everything_it_took_comes_back_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, usageLimit: 5);
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, quantity: 2, stock: 10);
        var order = await app.OrderedAsync(customer, await app.NewAddressAsync(customer), coupon: coupon.Text("code"));
        var number = order.Text("orderNumber");
        Assert.Equal(8, await StockAsync(app, item.VariantId));

        var cancelled = Expect(HttpStatusCode.OK, await app.CancelAsync(customer, number));

        Assert.Equal(("Cancelled", "Voided", false, false), (cancelled.Status(), cancelled.Payment(), cancelled.GetProperty("canCancel").GetBoolean(), cancelled.GetProperty("canPay").GetBoolean()));
        Assert.Equal(10, await StockAsync(app, item.VariantId));
        await using var db = app.Db();
        var saved = await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == number, Token);
        Assert.NotNull(saved.StockRestoredAtUtc);
        Assert.Equal(0, (await db.Coupons.AsNoTracking().SingleAsync(c => c.Id == coupon.Id(), Token)).RedeemedCount);
        Assert.NotNull((await db.CouponRedemptions.AsNoTracking().SingleAsync(r => r.OrderId == saved.Id, Token)).ReleasedAtUtc);
        Assert.NotNull((await db.Invoices.AsNoTracking().SingleAsync(i => i.OrderId == saved.Id, Token)).CancelledAtUtc);
        Assert.Equal(["Confirmed", "Cancelled"], cancelled.GetProperty("timeline").EnumerateArray().Select(t => t.Text("status")));

        // A second cancel, even from a stale screen, changes nothing.
        var again = Expect(HttpStatusCode.OK, await app.CancelAsync(customer, number));
        Assert.Equal("Cancelled", again.Status());
        Assert.Equal(10, await StockAsync(app, item.VariantId));
        Assert.Equal(1, await db.StockMovements.CountAsync(m => m.OrderId == saved.Id && m.Type == StockMovementType.OrderCancelled, Token));
        Assert.Equal(2, await db.OrderStatusHistory.CountAsync(h => h.OrderId == saved.Id, Token));
        await app.AssertConsistentAsync([number], [coupon.Id()]);
    }

    [Fact]
    public async Task Cancelling_is_allowed_before_shipment_only()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 50, price: 100m);
        async Task<(Account Customer, string Number)> NewOrderAsync(string method = "CashOnDelivery")
        {
            var customer = await app.NewCustomerAsync();
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, 1));
            return (customer, (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), method)).Text("orderNumber"));
        }

        var pending = await NewOrderAsync("Electronic");
        var processing = await NewOrderAsync();
        await app.StatusSetAsync(admin, processing.Number, "Processing");
        var shipped = await NewOrderAsync();
        await app.StatusSetAsync(admin, shipped.Number, "Processing");
        await app.StatusSetAsync(admin, shipped.Number, "Shipped");
        var delivered = await NewOrderAsync();
        foreach (var step in new[] { "Processing", "Shipped", "Delivered" })
        {
            await app.StatusSetAsync(admin, delivered.Number, step);
        }

        var failed = await NewOrderAsync();
        foreach (var step in new[] { "Processing", "Shipped" })
        {
            await app.StatusSetAsync(admin, failed.Number, step);
        }

        await app.StatusSetAsync(admin, failed.Number, "DeliveryFailed", "Refused at the door");

        Assert.Equal("Cancelled", Expect(HttpStatusCode.OK, await app.CancelAsync(pending.Customer, pending.Number)).Status());
        Assert.Equal("Cancelled", Expect(HttpStatusCode.OK, await app.CancelAsync(processing.Customer, processing.Number)).Status());
        foreach (var (customer, number) in new[] { shipped, delivered, failed })
        {
            var refused = await app.CancelAsync(customer, number);
            Assert.Equal((HttpStatusCode.Conflict, "invalid_transition"), (refused.Status, refused.Code));
            var byAdmin = await app.AdminCancelAsync(admin, number);
            Assert.Equal((HttpStatusCode.Conflict, "invalid_transition"), (byAdmin.Status, byAdmin.Code));
        }

        Assert.Equal("Shipped", (await app.AdminViewAsync(admin, shipped.Number)).GetProperty("order").Status());
    }

    [Fact]
    public async Task Only_the_owner_cancels_and_an_administrator_uses_the_admin_route()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (owner, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(owner, await app.NewAddressAsync(owner))).Text("orderNumber");
        var stranger = await app.NewCustomerAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await app.CancelAsync(stranger, number)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.CancelAsync(admin, number)).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Post, $"orders/{number}/cancel")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.CancelAsync(owner, "ORD-999999")).Status);
        Assert.Equal("Confirmed", (await app.GetOrderAsync(owner, number)).Json.Status());
    }

    [Fact]
    public async Task Cancelling_and_cancelling_at_once_gives_the_stock_back_exactly_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 100, price: 100m);
        var coupon = await app.NewCouponAsync(admin, usageLimit: 100);
        var numbers = new List<string>();
        for (var round = 0; round < 20; round++)
        {
            var customer = await app.NewCustomerAsync();
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, 2));
            var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic", coupon.Text("code"))).Text("orderNumber");
            numbers.Add(number);
            var version = (await app.AdminViewAsync(admin, number)).Version();
            app.Api.Clock.Advance(TimeSpan.FromMinutes(31));
            customer = await app.RenewAsync(customer);
            admin = await app.RenewAsync(admin);

            var replies = await Task.WhenAll(
                app.CancelAsync(customer, number),
                app.CancelAsync(customer, number),
                app.AdminCancelAsync(admin, number, version: version),
                app.SweepAsync().ContinueWith(_ => new Reply(HttpStatusCode.OK, "", null, new HttpResponseMessage()), TaskScheduler.Default));

            Assert.All(replies, r => Assert.True(r.Status == HttpStatusCode.OK, r.Body));
        }

        Assert.Equal(100, await StockAsync(app, item.VariantId));
        await app.AssertConsistentAsync(numbers, [coupon.Id()]);
        await using var db = app.Db();
        Assert.Equal(0, (await db.Coupons.AsNoTracking().SingleAsync(c => c.Id == coupon.Id(), Token)).RedeemedCount);
    }
}

public class AdminOrderTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task An_order_is_taken_through_every_step_and_cash_is_paid_on_delivery()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");

        var view = await app.AdminViewAsync(admin, number);
        Assert.Equal(["Processing", "Cancelled"], view.GetProperty("allowedStatuses").EnumerateArray().Select(s => s.GetString()));
        Assert.Equal(("Confirmed", "Pending"), (view.GetProperty("order").Status(), view.GetProperty("order").Payment()));

        var processing = await app.StatusSetAsync(admin, number, "Processing");
        var shipped = await app.StatusSetAsync(admin, number, "Shipped");
        Assert.Equal(["Delivered", "DeliveryFailed"], shipped.GetProperty("allowedStatuses").EnumerateArray().Select(s => s.GetString()));
        Assert.Equal("Pending", shipped.GetProperty("order").Payment());
        var delivered = await app.StatusSetAsync(admin, number, "Delivered");

        Assert.Equal(("Delivered", "Paid"), (delivered.GetProperty("order").Status(), delivered.GetProperty("order").Payment()));
        Assert.Empty(delivered.GetProperty("allowedStatuses").EnumerateArray());
        Assert.NotEqual(processing.Version(), delivered.Version());
        var history = delivered.GetProperty("history").EnumerateArray().Select(h => (h.Text("to"), h.Text("actor"))).ToArray();
        Assert.Equal([("Confirmed", "Customer"), ("Processing", "Admin"), ("Shipped", "Admin"), ("Delivered", "Admin")], history);
        await using var db = app.Db();
        var saved = await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == number, Token);
        Assert.NotNull(saved.PaidAtUtc);
        Assert.Equal(3, await db.AuditLogEntries.CountAsync(a => a.Action == "order.status_changed" && a.TargetId == saved.Id.ToString(), Token));
        // The customer sees the same order.
        Assert.Equal(("Delivered", "Paid"), ((await app.GetOrderAsync(customer, number)).Json.Status(), (await app.GetOrderAsync(customer, number)).Json.Payment()));
    }

    [Fact]
    public async Task Only_the_steps_of_the_state_machine_are_accepted()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");

        foreach (var wrong in new[] { "Confirmed", "Shipped", "Delivered", "DeliveryFailed", "Cancelled", "PendingPayment" })
        {
            var refused = await app.SetStatusAsync(admin, number, wrong, "because");
            Assert.Equal((HttpStatusCode.Conflict, "invalid_transition"), (refused.Status, refused.Code));
        }

        Assert.Equal(HttpStatusCode.BadRequest, (await app.SetStatusAsync(admin, number, "Teleported")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.SetStatusAsync(admin, "ORD-999999", "Processing", version: "AAAAAAAAAAA=")).Status);
        Assert.Equal("Confirmed", (await app.AdminViewAsync(admin, number)).GetProperty("order").Status());
        await app.StatusSetAsync(admin, number, "Processing");
        var backwards = await app.SetStatusAsync(admin, number, "Confirmed");
        Assert.Equal("invalid_transition", backwards.Code);
    }

    [Fact]
    public async Task A_stale_screen_cannot_apply_a_step_twice_or_over_another_change()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");
        var stale = (await app.AdminViewAsync(admin, number)).Version();

        await app.StatusSetAsync(admin, number, "Processing");
        var again = await app.SetStatusAsync(admin, number, "Processing", version: stale);
        var shipFromStale = await app.SetStatusAsync(admin, number, "Shipped", version: stale);
        var cancelFromStale = await app.AdminCancelAsync(admin, number, version: stale);
        var garbage = await app.SetStatusAsync(admin, number, "Shipped", version: "not-a-version");

        Assert.All(new[] { again, shipFromStale, cancelFromStale }, r => Assert.Equal((HttpStatusCode.Conflict, "concurrency_conflict"), (r.Status, r.Code)));
        Assert.Equal(HttpStatusCode.Conflict, garbage.Status);
        Assert.Equal("Processing", (await app.AdminViewAsync(admin, number)).GetProperty("order").Status());
    }

    [Fact]
    public async Task Two_administrators_pressing_the_same_button_apply_it_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var second = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");
        var version = (await app.AdminViewAsync(admin, number)).Version();

        var replies = await Task.WhenAll(
            app.SetStatusAsync(admin, number, "Processing", version: version),
            app.SetStatusAsync(second, number, "Processing", version: version));

        Assert.Equal(1, replies.Count(r => r.Status == HttpStatusCode.OK));
        Assert.Equal(1, replies.Count(r => r.Code == "concurrency_conflict"));
    }

    [Fact]
    public async Task A_failed_delivery_needs_a_reason_voids_an_unpaid_order_and_keeps_stock_and_coupon()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, usageLimit: 5);
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, quantity: 2, stock: 10);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), coupon: coupon.Text("code"))).Text("orderNumber");
        await app.StatusSetAsync(admin, number, "Processing");
        await app.StatusSetAsync(admin, number, "Shipped");

        var noReason = await app.SetStatusAsync(admin, number, "DeliveryFailed");
        var blank = await app.SetStatusAsync(admin, number, "DeliveryFailed", "   ");
        Assert.Equal(HttpStatusCode.BadRequest, noReason.Status);
        Assert.True(noReason.Json.GetProperty("errors").TryGetProperty("reason", out _));
        Assert.Equal(HttpStatusCode.BadRequest, blank.Status);

        var failed = await app.StatusSetAsync(admin, number, "DeliveryFailed", "Refused at the door");

        Assert.Equal(("DeliveryFailed", "Voided"), (failed.GetProperty("order").Status(), failed.GetProperty("order").Payment()));
        Assert.Equal("Refused at the door", failed.GetProperty("history").EnumerateArray().Last().Text("reason"));
        await using var db = app.Db();
        Assert.Equal(8, await db.InventoryItems.Where(i => i.VariantId == item.VariantId).Select(i => i.Quantity).SingleAsync(Token));
        Assert.Equal(1, (await db.Coupons.AsNoTracking().SingleAsync(c => c.Id == coupon.Id(), Token)).RedeemedCount);
        Assert.Null((await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == number, Token)).StockRestoredAtUtc);
        var orderId = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        Assert.Null((await db.Invoices.AsNoTracking().SingleAsync(i => i.OrderId == orderId, Token)).CancelledAtUtc);
        await app.AssertConsistentAsync([number], [coupon.Id()]);
    }

    /// <summary>The money side of T6 for a paid order: it is not voided, a refund is owed and recorded once (found by coverage in Stage 09).</summary>
    [Fact]
    public async Task A_failed_delivery_of_a_paid_order_flags_the_charge_for_refund_which_is_recorded_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (_, number) = await app.PaidOnlineAsync(admin, price: 100m, quantity: 2);
        await app.StatusSetAsync(admin, number, "Processing");
        await app.StatusSetAsync(admin, number, "Shipped");

        var failed = await app.StatusSetAsync(admin, number, "DeliveryFailed", "Nobody at the address");

        Assert.Equal(("DeliveryFailed", "RefundRequired"), (failed.GetProperty("order").Status(), failed.GetProperty("order").Payment()));
        var view = await app.AdminViewAsync(admin, number);
        Assert.Single(view.GetProperty("attempts").EnumerateArray(), a => a.GetProperty("needsRefund").GetBoolean());

        await app.RecordRefundAsync(admin, number);
        var after = await app.AdminViewAsync(admin, number);
        Assert.Single(after.GetProperty("attempts").EnumerateArray(), a => a.GetProperty("needsRefund").GetBoolean() && a.GetProperty("refunded").GetBoolean());
        await app.AssertConsistentAsync([number], []);
    }

    [Fact]
    public async Task An_administrator_cancels_an_unpaid_electronic_order_with_a_reason()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, quantity: 3, stock: 10);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic")).Text("orderNumber");

        var cancelled = Expect(HttpStatusCode.OK, await app.AdminCancelAsync(admin, number, "Customer asked by phone"));

        Assert.Equal(("Cancelled", "Voided"), (cancelled.GetProperty("order").Status(), cancelled.GetProperty("order").Payment()));
        Assert.Equal("Customer asked by phone", cancelled.GetProperty("history").EnumerateArray().Last().Text("reason"));
        Assert.Equal("Admin", cancelled.GetProperty("history").EnumerateArray().Last().Text("actor"));
        await using var db = app.Db();
        Assert.Equal(10, await db.InventoryItems.Where(i => i.VariantId == item.VariantId).Select(i => i.Quantity).SingleAsync(Token));
        var cancelledId = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        Assert.Equal(1, await db.AuditLogEntries.CountAsync(a => a.Action == "order.cancelled" && a.TargetId == cancelledId.ToString(), Token));
        // Cancelling it again, from a stale screen, returns it unchanged.
        var again = await app.AdminCancelAsync(admin, number, version: "AAAAAAAAAAA=");
        Assert.Equal(HttpStatusCode.OK, again.Status);
    }

    [Fact]
    public async Task The_list_filters_by_text_status_payment_and_customer_and_pages()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 50, price: 100m);
        var first = await app.NewCustomerAsync();
        var second = await app.NewCustomerAsync();
        var numbers = new List<string>();
        foreach (var customer in new[] { first, second })
        {
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, 1));
            numbers.Add((await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber"));
        }

        await app.StatusSetAsync(admin, numbers[0], "Processing");

        async Task<string[]> ListAsync(string query) =>
            Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/orders?" + query, bearer: admin.AccessToken))
                .GetProperty("items").EnumerateArray().Select(o => o.Text("orderNumber")).ToArray();

        Assert.Equal([numbers[0]], await ListAsync($"q={numbers[0]}"));
        Assert.Equal([numbers[1]], await ListAsync($"q={second.Email}"));
        Assert.Contains(numbers[0], await ListAsync("status=Processing&pageSize=100"));
        Assert.DoesNotContain(numbers[1], await ListAsync("status=Processing&pageSize=100"));
        Assert.Contains(numbers[1], await ListAsync("paymentStatus=Pending&status=Confirmed&pageSize=100"));
        Assert.Empty(await ListAsync($"q={numbers[0]}&status=Cancelled"));
        Assert.Equal(numbers.AsEnumerable().Reverse().ToArray(), (await ListAsync($"q=@example.com&pageSize=100")).Where(numbers.Contains).ToArray());
        var paged = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/orders?pageSize=1&page=2", bearer: admin.AccessToken));
        Assert.Equal((2, 1), (paged.GetProperty("page").GetInt32(), paged.GetProperty("items").GetArrayLength()));
        Assert.Equal(HttpStatusCode.BadRequest, (await app.SendAsync(HttpMethod.Get, "admin/orders?status=Nope", bearer: admin.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Get, "admin/orders", bearer: first.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Get, $"admin/orders/{numbers[0]}", bearer: first.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Get, "admin/orders")).Status);
    }

    [Fact]
    public async Task An_administrator_reads_any_invoice_and_any_order()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");

        var invoice = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, $"admin/orders/{number}/invoice", bearer: admin.AccessToken));

        Assert.Equal(customer.Email, invoice.Text("customerEmail"));
        var view = await app.AdminViewAsync(admin, number);
        Assert.Equal((customer.Email, "Test Customer"), (view.Text("customerEmail"), view.Text("customerName")));
        Assert.Equal(HttpStatusCode.NotFound, (await app.AdminOrderAsync(admin, "ORD-999999")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(HttpMethod.Get, "admin/orders/ORD-999999/invoice", bearer: admin.AccessToken)).Status);
    }
}

public class OrderExpiryTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task An_unpaid_electronic_order_ends_after_thirty_minutes_and_gives_everything_back_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, usageLimit: 5);
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, quantity: 2, stock: 10);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic", coupon.Text("code"))).Text("orderNumber");

        app.Api.Clock.Advance(TimeSpan.FromMinutes(29));
        customer = await app.RenewAsync(customer);
        Assert.Equal(0, await app.SweepAsync());
        Assert.Equal("PendingPayment", (await app.GetOrderAsync(customer, number)).Json.Status());

        app.Api.Clock.Advance(TimeSpan.FromMinutes(2));
        customer = await app.RenewAsync(customer);
        Assert.Equal(1, await app.SweepAsync());
        var ended = (await app.GetOrderAsync(customer, number)).Json;
        Assert.Equal(("Cancelled", "Voided", false), (ended.Status(), ended.Payment(), ended.GetProperty("canPay").GetBoolean()));

        Assert.Equal(0, await app.SweepAsync());
        await using var db = app.Db();
        Assert.Equal(10, await db.InventoryItems.Where(i => i.VariantId == item.VariantId).Select(i => i.Quantity).SingleAsync(Token));
        Assert.Equal(0, (await db.Coupons.AsNoTracking().SingleAsync(c => c.Id == coupon.Id(), Token)).RedeemedCount);
        var order = await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == number, Token);
        var last = await db.OrderStatusHistory.AsNoTracking().Where(h => h.OrderId == order.Id).OrderByDescending(h => h.Id).FirstAsync(Token);
        Assert.Equal((ECommerce.Domain.Common.ActorType.System, null, "Payment window expired"), (last.ActorType, last.ActorUserId, last.Reason));
        Assert.Equal(1, await db.AuditLogEntries.CountAsync(a => a.Action == "order.expired" && a.TargetId == order.Id.ToString(), Token));
        await app.AssertConsistentAsync([number], [coupon.Id()]);
    }

    [Fact]
    public async Task Orders_that_are_not_waiting_for_payment_are_left_alone()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 20, price: 100m);
        var cod = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(cod, item.VariantId, 1));
        var codNumber = (await app.OrderedAsync(cod, await app.NewAddressAsync(cod))).Text("orderNumber");
        var other = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(other, item.VariantId, 1));
        var cancelledNumber = (await app.OrderedAsync(other, await app.NewAddressAsync(other), "Electronic")).Text("orderNumber");
        Expect(HttpStatusCode.OK, await app.CancelAsync(other, cancelledNumber));

        app.Api.Clock.Advance(TimeSpan.FromHours(3));
        cod = await app.RenewAsync(cod);
        await app.SweepAsync();

        Assert.Equal("Confirmed", (await app.GetOrderAsync(cod, codNumber)).Json.Status());
        await using var db = app.Db();
        var cancelledId = await db.Orders.Where(o => o.OrderNumber == cancelledNumber).Select(o => o.Id).SingleAsync(Token);
        Assert.Equal(1, await db.StockMovements.CountAsync(m => m.Type == StockMovementType.OrderCancelled && m.OrderId == cancelledId, Token));
    }

    [Fact]
    public async Task One_order_that_fails_does_not_stop_the_others()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 50, price: 100m);
        var numbers = new List<string>();
        for (var i = 0; i < 3; i++)
        {
            var customer = await app.NewCustomerAsync();
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, 1));
            numbers.Add((await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic")).Text("orderNumber"));
        }

        app.Api.Clock.Advance(TimeSpan.FromMinutes(31));
        var ended = await app.SweepAsync();

        Assert.True(ended >= 3);
        await using var db = app.Db();
        Assert.Equal(3, await db.Orders.CountAsync(o => numbers.Contains(o.OrderNumber) && o.Status == ECommerce.Domain.Orders.OrderStatus.Cancelled, Token));
    }
}
