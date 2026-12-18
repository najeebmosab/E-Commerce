using System.Net;
using System.Text;
using System.Text.Json;
using ECommerce.Application.Features.Payments;
using ECommerce.Domain.Orders;
using ECommerce.Domain.Payments;
using ECommerce.Infrastructure.Payments;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

internal static class PaymentHarness
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public static Task<Reply> StartPaymentAsync(this AuthHarness app, Account customer, string number, Guid? key = null) =>
        app.SendAsync(HttpMethod.Post, $"orders/{number}/payment-attempts", bearer: customer.AccessToken,
            headers: new() { ["Idempotency-Key"] = (key ?? Guid.NewGuid()).ToString() });

    public static async Task<string> SessionAsync(this AuthHarness app, Account customer, string number) =>
        Expect(HttpStatusCode.Created, await app.StartPaymentAsync(customer, number)).Text("sessionReference");

    /// <summary>Plays a scenario at the sandbox and waits until the gateway has delivered everything it was going to.</summary>
    public static async Task<Reply> PlayAsync(this AuthHarness app, Account customer, string session, string scenario)
    {
        var reply = await app.SendAsync(HttpMethod.Post, $"sim-gateway/sessions/{session}/complete", new { scenario }, customer.AccessToken);
        await app.Api.Services.GetRequiredService<SimulatedGateway>().WhenIdleAsync();
        return reply;
    }

    public static async Task<(Account Customer, string Number, string Session)> ElectronicOrderAsync(
        this AuthHarness app, Account admin, decimal price = 100m, int stock = 10)
    {
        var (customer, _) = await app.ShopperAsync(admin, price: price, stock: stock);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic")).Text("orderNumber");
        return (customer, number, await app.SessionAsync(customer, number));
    }

    public static object Notification(string session, string transaction, string outcome = "Succeeded", decimal amount = 0, string currency = "ILS", Guid? eventId = null) =>
        new { eventId = eventId ?? Guid.NewGuid(), sessionReference = session, transactionId = transaction, outcome, amount, currency, occurredAt = DateTime.UtcNow };

    /// <summary>Posts exactly these bytes with this signature, as a caller who is not our gateway would.</summary>
    public static async Task<Reply> PostRawAsync(this AuthHarness app, string json, long? timestamp = null, string? signature = null, string? secret = null)
    {
        var ts = timestamp ?? app.Api.Clock.GetUtcNow().ToUnixTimeSeconds();
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/payments/notifications")
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json"),
        };
        request.Headers.Add(PaymentSignature.TimestampHeader, ts.ToString());
        request.Headers.Add(PaymentSignature.SignatureHeader, signature ?? PaymentSignature.Sign(secret ?? app.Api.GatewaySecret, ts, Encoding.UTF8.GetBytes(json)));
        using var client = app.Api.CreateHttpsClient();
        var response = await client.SendAsync(request, Token);
        return new Reply(response.StatusCode, await response.Content.ReadAsStringAsync(Token), null, response);
    }

    public static Task<Reply> SignedAsync(this AuthHarness app, object notification) =>
        app.PostRawAsync(JsonSerializer.Serialize(notification, new JsonSerializerOptions(JsonSerializerDefaults.Web)));

    public static async Task<decimal> TotalAsync(this AuthHarness app, string number)
    {
        await using var db = app.Db();
        return await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.GrandTotal).SingleAsync(Token);
    }
}

public class PaymentStartTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_payment_session_is_started_for_my_unpaid_electronic_order_and_the_same_key_gives_the_same_session()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic")).Text("orderNumber");
        var key = Guid.NewGuid();

        var first = await app.StartPaymentAsync(customer, number, key);
        var replay = await app.StartPaymentAsync(customer, number, key);
        var other = await app.StartPaymentAsync(customer, number);

        Assert.Equal((HttpStatusCode.Created, HttpStatusCode.OK, HttpStatusCode.Created), (first.Status, replay.Status, other.Status));
        Assert.Equal(first.Json.Text("sessionReference"), replay.Json.Text("sessionReference"));
        Assert.NotEqual(first.Json.Text("sessionReference"), other.Json.Text("sessionReference"));
        Assert.Equal(await app.TotalAsync(number), first.Json.GetProperty("amount").GetDecimal());
        Assert.Equal("ILS", first.Json.Text("currency"));
        await using var db = app.Db();
        var startedFor = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        Assert.Equal(2, await db.PaymentAttempts.CountAsync(a => a.OrderId == startedFor, Token));
    }

    [Fact]
    public async Task Only_the_owner_of_a_payable_order_can_start_a_payment()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var electronic = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic")).Text("orderNumber");
        var (cashCustomer, _) = await app.ShopperAsync(admin, price: 100m);
        var cash = (await app.OrderedAsync(cashCustomer, await app.NewAddressAsync(cashCustomer))).Text("orderNumber");
        var stranger = await app.NewCustomerAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await app.StartPaymentAsync(stranger, electronic)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.StartPaymentAsync(admin, electronic)).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Post, $"orders/{electronic}/payment-attempts")).Status);
        var cashReply = await app.StartPaymentAsync(cashCustomer, cash);
        Assert.Equal((HttpStatusCode.Conflict, "order_not_payable"), (cashReply.Status, cashReply.Code));
        var noKey = await app.SendAsync(HttpMethod.Post, $"orders/{electronic}/payment-attempts", bearer: customer.AccessToken);
        Assert.Equal((HttpStatusCode.BadRequest, "idempotency_key_required"), (noKey.Status, noKey.Code));

        Expect(HttpStatusCode.OK, await app.CancelAsync(customer, electronic));
        var cancelled = await app.StartPaymentAsync(customer, electronic);
        Assert.Equal((HttpStatusCode.Conflict, "order_not_payable"), (cancelled.Status, cancelled.Code));
    }

    [Fact]
    public async Task A_window_that_has_run_out_refuses_a_new_payment_before_the_sweep_has_run()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic")).Text("orderNumber");

        app.Api.Clock.Advance(TimeSpan.FromMinutes(31));
        customer = await app.RenewAsync(customer);

        var reply = await app.StartPaymentAsync(customer, number);
        Assert.Equal((HttpStatusCode.Conflict, "order_not_payable"), (reply.Status, reply.Code));
    }
}

public class PaymentScenarioTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_successful_payment_confirms_the_order_once_and_issues_the_invoice()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session) = await app.ElectronicOrderAsync(admin);

        Assert.Equal(HttpStatusCode.Accepted, (await app.PlayAsync(customer, session, "success")).Status);

        var order = (await app.GetOrderAsync(customer, number)).Json;
        Assert.Equal(("Confirmed", "Paid", false), (order.Status(), order.Payment(), order.GetProperty("canPay").GetBoolean()));
        await using var db = app.Db();
        var saved = await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == number, Token);
        Assert.NotNull(saved.PaidAtUtc);
        Assert.Null(saved.PaymentExpiresAtUtc);
        var attempt = await db.PaymentAttempts.AsNoTracking().SingleAsync(a => a.OrderId == saved.Id, Token);
        Assert.Equal((PaymentAttemptStatus.Succeeded, true), (attempt.Status, attempt.IsApplied));
        Assert.StartsWith("txn_", attempt.ProviderTransactionId);
        Assert.True(await db.Invoices.AnyAsync(i => i.OrderId == saved.Id && i.CancelledAtUtc == null, Token));
        var notification = await db.PaymentNotifications.AsNoTracking().SingleAsync(n => n.PaymentAttemptId == attempt.Id, Token);
        Assert.Equal(NotificationResult.Applied, notification.Result);
        // No card data is stored anywhere in the attempt or the notification.
        Assert.DoesNotContain("card", JsonSerializer.Serialize(attempt) + JsonSerializer.Serialize(notification), StringComparison.OrdinalIgnoreCase);
        await app.AssertConsistentAsync([number], []);

        // After payment there is nothing left to pay and a new session is refused.
        var again = await app.StartPaymentAsync(customer, number);
        Assert.Equal("order_not_payable", again.Code);
    }

    [Fact]
    public async Task A_failed_payment_leaves_the_order_open_for_another_try()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session) = await app.ElectronicOrderAsync(admin);

        await app.PlayAsync(customer, session, "failure");

        var order = (await app.GetOrderAsync(customer, number)).Json;
        Assert.Equal(("PendingPayment", "Pending", true), (order.Status(), order.Payment(), order.GetProperty("canPay").GetBoolean()));
        Assert.Equal("Failed", order.GetProperty("attempts")[0].Text("status"));

        var retry = await app.SessionAsync(customer, number);
        await app.PlayAsync(customer, retry, "success");
        Assert.Equal(("Confirmed", "Paid"), ((await app.GetOrderAsync(customer, number)).Json.Status(), (await app.GetOrderAsync(customer, number)).Json.Payment()));
    }

    [Fact]
    public async Task A_delayed_success_confirms_the_order_when_it_arrives()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session) = await app.ElectronicOrderAsync(admin);

        var accepted = await app.PlayAsync(customer, session, "delayed_success");

        Assert.Equal(0, accepted.Json.GetProperty("notificationDelaySeconds").GetInt32());
        Assert.Equal("Paid", (await app.GetOrderAsync(customer, number)).Json.Payment());
    }

    [Fact]
    public async Task A_timeout_sends_nothing_and_the_order_expires_with_its_window()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session) = await app.ElectronicOrderAsync(admin);

        await app.PlayAsync(customer, session, "timeout");

        Assert.Empty(app.Api.Sent);
        Assert.Equal("PendingPayment", (await app.GetOrderAsync(customer, number)).Json.Status());
        app.Api.Clock.Advance(TimeSpan.FromMinutes(31));
        Assert.True(await app.SweepAsync() >= 1);
        Assert.Equal("Cancelled", (await app.GetOrderAsync(await app.RenewAsync(customer), number)).Json.Status());
    }

    [Fact]
    public async Task The_same_notification_twice_is_applied_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session) = await app.ElectronicOrderAsync(admin);

        await app.PlayAsync(customer, session, "duplicate_notification");

        Assert.Equal(2, app.Api.Sent.Count);
        await using var db = app.Db();
        var orderId = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        Assert.Equal(1, await db.PaymentNotifications.CountAsync(n => db.PaymentAttempts.Any(a => a.Id == n.PaymentAttemptId && a.OrderId == orderId), Token));
        Assert.Equal(1, await db.PaymentAttempts.CountAsync(a => a.OrderId == orderId, Token));
        Assert.Equal(("Confirmed", "Paid"), ((await app.GetOrderAsync(customer, number)).Json.Status(), (await app.GetOrderAsync(customer, number)).Json.Payment()));
        Assert.Equal(2, await db.OrderStatusHistory.CountAsync(h => h.OrderId == orderId, Token));
        await app.AssertConsistentAsync([number], []);
    }

    [Fact]
    public async Task Paying_twice_keeps_the_order_paid_and_flags_the_second_charge_for_refund()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session) = await app.ElectronicOrderAsync(admin);

        await app.PlayAsync(customer, session, "duplicate_charge");

        var order = (await app.GetOrderAsync(customer, number)).Json;
        Assert.Equal(("Confirmed", "Paid"), (order.Status(), order.Payment()));
        await using var db = app.Db();
        var orderId = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        var attempts = await db.PaymentAttempts.AsNoTracking().Where(a => a.OrderId == orderId).OrderBy(a => a.Id).ToListAsync(Token);
        Assert.Equal(2, attempts.Count);
        Assert.Equal([true, false], attempts.Select(a => a.IsApplied));
        Assert.Equal([false, true], attempts.Select(a => a.NeedsRefund));
        var notOwed = await app.SendAsync(HttpMethod.Post, $"admin/orders/{number}/refunds", new { paymentAttemptId = attempts[0].Id, note = "Not owed" }, admin.AccessToken);
        Assert.Equal((HttpStatusCode.Conflict, "refund_not_applicable"), (notOwed.Status, notOwed.Code));
        Assert.NotEqual(attempts[0].ProviderTransactionId, attempts[1].ProviderTransactionId);
        var filtered = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/orders?needsRefund=true&pageSize=100", bearer: admin.AccessToken));
        Assert.Contains(number, filtered.GetProperty("items").EnumerateArray().Select(o => o.Text("orderNumber")));
        await app.AssertConsistentAsync([number], []);
    }

    [Fact]
    public async Task A_payment_that_arrives_after_cancellation_never_reopens_the_order_and_needs_a_refund_that_an_administrator_records()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, stock: 10);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic")).Text("orderNumber");
        var session = await app.SessionAsync(customer, number);
        Expect(HttpStatusCode.OK, await app.CancelAsync(customer, number));

        await app.PlayAsync(customer, session, "success");

        var order = (await app.GetOrderAsync(customer, number)).Json;
        Assert.Equal(("Cancelled", "RefundRequired"), (order.Status(), order.Payment()));
        await using var db = app.Db();
        Assert.Equal(10, await db.InventoryItems.Where(i => i.VariantId == item.VariantId).Select(i => i.Quantity).SingleAsync(Token));
        var view = await app.AdminViewAsync(admin, number);
        Assert.Contains(view.GetProperty("attempts").EnumerateArray(), a => a.GetProperty("needsRefund").GetBoolean());

        var attemptId = view.GetProperty("attempts").EnumerateArray().Single(a => a.GetProperty("needsRefund").GetBoolean()).GetProperty("id").GetInt32();
        var done = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Post, $"admin/orders/{number}/refunds",
            new { paymentAttemptId = attemptId, note = "Simulated refund" }, admin.AccessToken));
        Assert.Equal(("Cancelled", "Refunded"), (done.GetProperty("order").Status(), done.GetProperty("order").Payment()));
        var again = await app.SendAsync(HttpMethod.Post, $"admin/orders/{number}/refunds",
            new { paymentAttemptId = attemptId, note = "Again" }, admin.AccessToken);
        // Recording the same refund again changes nothing.
        Assert.Equal(HttpStatusCode.OK, again.Status);
        await using var refundDb = app.Db();
        Assert.Equal(1, await refundDb.Refunds.CountAsync(r => r.PaymentAttemptId == attemptId, Token));
        await app.AssertConsistentAsync([number], []);
    }

    [Fact]
    public async Task A_payment_that_arrives_after_the_window_but_before_the_sweep_is_not_accepted_as_a_valid_order()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session) = await app.ElectronicOrderAsync(admin);

        app.Api.Clock.Advance(TimeSpan.FromMinutes(31));
        customer = await app.RenewAsync(customer);
        await app.PlayAsync(customer, session, "success");

        var order = (await app.GetOrderAsync(customer, number)).Json;
        Assert.Equal(("Cancelled", "RefundRequired"), (order.Status(), order.Payment()));
        await app.AssertConsistentAsync([number], []);
    }

    [Fact]
    public async Task The_sandbox_belongs_to_the_buyer_and_is_off_when_disabled()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _, session) = await app.ElectronicOrderAsync(admin);
        var stranger = await app.NewCustomerAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await app.PlayAsync(stranger, session, "success")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.PlayAsync(customer, "sim_unknown", "success")).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await app.PlayAsync(customer, session, "teleport")).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.PlayAsync(admin, session, "success")).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Post, $"sim-gateway/sessions/{session}/complete", new { scenario = "success" })).Status);

        await using var off = new AuthHarness(database, settings: new() { ["Payments:SimulatorEnabled"] = "false" });
        var offAdmin = await off.NewAdminAsync();
        var (offCustomer, _, offSession) = await off.ElectronicOrderAsync(offAdmin);
        Assert.Equal(HttpStatusCode.NotFound, (await off.PlayAsync(offCustomer, offSession, "success")).Status);
    }
}

public class PaymentNotificationSecurityTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static async Task<(AuthHarness App, Account Customer, string Number, string Session, decimal Total)> StartAsync(TestDatabase database)
    {
        var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session) = await app.ElectronicOrderAsync(admin);
        return (app, customer, number, session, await app.TotalAsync(number));
    }

    [Fact]
    public async Task A_signed_notification_from_outside_the_simulator_is_accepted_and_applied()
    {
        var (app, customer, number, session, total) = await StartAsync(database);
        await using var _ = app;

        var reply = await app.SignedAsync(PaymentHarness.Notification(session, "ext_001", amount: total));

        Assert.Equal(HttpStatusCode.OK, reply.Status);
        Assert.Equal("Paid", (await app.GetOrderAsync(customer, number)).Json.Payment());
    }

    [Fact]
    public async Task A_wrong_missing_or_tampered_signature_is_refused_and_changes_nothing()
    {
        var (app, customer, number, session, total) = await StartAsync(database);
        await using var _ = app;
        var json = JsonSerializer.Serialize(PaymentHarness.Notification(session, "ext_002", amount: total), new JsonSerializerOptions(JsonSerializerDefaults.Web));

        var wrongSecret = await app.PostRawAsync(json, secret: new string('x', 40));
        var tampered = await app.PostRawAsync(json.Replace("ext_002", "ext_003"), signature: PaymentSignature.Sign(app.Api.GatewaySecret, app.Api.Clock.GetUtcNow().ToUnixTimeSeconds(), Encoding.UTF8.GetBytes(json)));
        var junk = await app.PostRawAsync(json, signature: "v1=00");
        var noVersion = await app.PostRawAsync(json, signature: "abc");
        var bare = await app.SendAsync(HttpMethod.Post, "payments/notifications", JsonDocument.Parse(json).RootElement);

        Assert.All(new[] { wrongSecret, tampered, junk, noVersion, bare }, r => Assert.Equal((HttpStatusCode.Unauthorized, "invalid_signature"), (r.Status, r.Code)));
        Assert.Equal("Pending", (await app.GetOrderAsync(customer, number)).Json.Payment());
        await using var db = app.Db();
        Assert.Equal(0, await db.PaymentNotifications.CountAsync(n => n.SessionReference == session, Token));
    }

    [Fact]
    public async Task A_notification_outside_the_replay_window_is_refused_even_if_correctly_signed()
    {
        var (app, customer, number, session, total) = await StartAsync(database);
        await using var _ = app;
        var json = JsonSerializer.Serialize(PaymentHarness.Notification(session, "ext_004", amount: total), new JsonSerializerOptions(JsonSerializerDefaults.Web));
        var now = app.Api.Clock.GetUtcNow().ToUnixTimeSeconds();
        // The test clock keeps running while the requests are made, so the values keep well clear of the 300 s edge.

        var old = await app.PostRawAsync(json, timestamp: now - 330);
        var future = await app.PostRawAsync(json, timestamp: now + 330);
        var edge = await app.PostRawAsync(json, timestamp: now - 270);

        Assert.Equal(HttpStatusCode.Unauthorized, old.Status);
        Assert.Equal(HttpStatusCode.Unauthorized, future.Status);
        Assert.Equal(HttpStatusCode.OK, edge.Status);
        Assert.Equal("Paid", (await app.GetOrderAsync(customer, number)).Json.Payment());
    }

    [Fact]
    public async Task A_captured_notification_replayed_later_changes_nothing()
    {
        var (app, customer, number, session, _) = await StartAsync(database);
        await using var _ = app;
        await app.PlayAsync(customer, session, "success");
        var captured = app.Api.Sent.Single();

        var replay = await app.PostRawAsync(captured.Json, captured.Timestamp, captured.Signature);

        Assert.Equal(HttpStatusCode.OK, replay.Status);
        await using var db = app.Db();
        var orderId = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        Assert.Equal(1, await db.PaymentNotifications.CountAsync(n => db.PaymentAttempts.Any(a => a.Id == n.PaymentAttemptId && a.OrderId == orderId), Token));
        Assert.Equal(1, await db.PaymentAttempts.CountAsync(a => a.OrderId == orderId, Token));
        // Once the window has passed the same bytes are refused outright.
        app.Api.Clock.Advance(TimeSpan.FromMinutes(10));
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.PostRawAsync(captured.Json, captured.Timestamp, captured.Signature)).Status);
    }

    [Fact]
    public async Task The_same_provider_transaction_under_a_new_event_is_still_processed_once()
    {
        var (app, customer, number, session, total) = await StartAsync(database);
        await using var _ = app;

        await app.SignedAsync(PaymentHarness.Notification(session, "ext_005", amount: total));
        await app.SignedAsync(PaymentHarness.Notification(session, "ext_005", amount: total));

        await using var db = app.Db();
        var orderId = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        Assert.Equal(1, await db.PaymentAttempts.CountAsync(a => a.OrderId == orderId, Token));
        Assert.Equal("Paid", (await app.GetOrderAsync(customer, number)).Json.Payment());
    }

    [Fact]
    public async Task A_wrong_amount_or_currency_never_confirms_the_order()
    {
        var (app, customer, number, session, total) = await StartAsync(database);
        await using var _ = app;

        Assert.Equal(HttpStatusCode.OK, (await app.SignedAsync(PaymentHarness.Notification(session, "ext_006", amount: total - 1))).Status);
        Assert.Equal(HttpStatusCode.OK, (await app.SignedAsync(PaymentHarness.Notification(session, "ext_007", amount: total, currency: "USD"))).Status);

        Assert.Equal(("PendingPayment", "Pending"), ((await app.GetOrderAsync(customer, number)).Json.Status(), (await app.GetOrderAsync(customer, number)).Json.Payment()));
        await using var db = app.Db();
        Assert.Equal(2, await db.PaymentNotifications.CountAsync(n => n.SessionReference == session && n.Result == NotificationResult.AmountMismatch, Token));
        Assert.True(await db.AuditLogEntries.AnyAsync(a => a.Action == "payment.amount_mismatch", Token));
    }

    [Fact]
    public async Task An_unknown_session_is_recorded_and_acknowledged_without_touching_any_order()
    {
        var (app, _, number, _, total) = await StartAsync(database);
        await using var _ = app;

        var reply = await app.SignedAsync(PaymentHarness.Notification("sim_nobody", "ext_008", amount: total));

        Assert.Equal(HttpStatusCode.OK, reply.Status);
        await using var db = app.Db();
        Assert.Equal(NotificationResult.UnknownSession, (await db.PaymentNotifications.AsNoTracking().SingleAsync(n => n.SessionReference == "sim_nobody", Token)).Result);
        Assert.Equal("Pending", (await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == number, Token)).PaymentStatus.ToString());
    }

    [Fact]
    public async Task A_failure_after_a_successful_payment_does_not_unpay_the_order()
    {
        var (app, customer, number, session, total) = await StartAsync(database);
        await using var _ = app;
        await app.SignedAsync(PaymentHarness.Notification(session, "ext_009", amount: total));

        await app.SignedAsync(PaymentHarness.Notification(session, "ext_010", "Failed", total));

        Assert.Equal(("Confirmed", "Paid"), ((await app.GetOrderAsync(customer, number)).Json.Status(), (await app.GetOrderAsync(customer, number)).Json.Payment()));
    }

    [Fact]
    public async Task Malformed_oversized_and_unknown_field_bodies_are_rejected_after_the_signature_check()
    {
        var (app, _, _, session, total) = await StartAsync(database);
        await using var _ = app;

        var notJson = await app.PostRawAsync("not json");
        var badOutcome = await app.SignedAsync(PaymentHarness.Notification(session, "ext_011", "Maybe", total));
        var extra = await app.PostRawAsync("{\"eventId\":\"" + Guid.NewGuid() + "\",\"cardNumber\":\"4111111111111111\"}");
        var huge = await app.PostRawAsync(new string('a', 20_000));

        Assert.Equal(HttpStatusCode.BadRequest, notJson.Status);
        Assert.Equal(HttpStatusCode.BadRequest, badOutcome.Status);
        Assert.Equal(HttpStatusCode.BadRequest, extra.Status);
        Assert.Equal(HttpStatusCode.Unauthorized, huge.Status);
    }

    [Fact]
    public async Task The_secret_never_appears_in_logs_or_responses()
    {
        var (app, customer, _, session, total) = await StartAsync(database);
        await using var _ = app;
        var replies = new List<string>
        {
            (await app.PostRawAsync("{}", signature: "v1=bad")).Body,
            (await app.SignedAsync(PaymentHarness.Notification(session, "ext_012", amount: total))).Body,
            (await app.PlayAsync(customer, session, "success")).Body,
        };

        Assert.DoesNotContain(replies, body => body.Contains(app.Api.GatewaySecret));
        Assert.DoesNotContain(app.Api.Logs, line => line.Contains(app.Api.GatewaySecret) || line.Contains("4111"));
    }
}

/// <summary>The limits of the order and payment endpoints (the test hosts raise them unless a test lowers one).</summary>
public class OrderAndPaymentRateLimitTests(TestDatabase database)
{
    [Theory]
    [InlineData("place-order")]
    [InlineData("payment-attempt")]
    [InlineData("payment-simulate")]
    [InlineData("payment-webhook")]
    public async Task Each_order_and_payment_endpoint_is_rate_limited(string policy)
    {
        await using var app = new AuthHarness(database, new() { [$"RateLimiting:Policies:{policy}"] = "2" });
        var customer = policy == "payment-webhook" ? null : await app.NewCustomerAsync();

        Task<Reply> Call() => policy switch
        {
            // None of these calls does anything: they are refused for another reason, once the limit lets them through.
            "place-order" => app.PlaceAsync(customer!, 1, 1m),
            "payment-attempt" => app.StartPaymentAsync(customer!, "ORD-0"),
            "payment-simulate" => app.SendAsync(HttpMethod.Post, "sim-gateway/sessions/SIM-0/complete", new { scenario = "success" }, customer!.AccessToken),
            _ => app.SendAsync(HttpMethod.Post, "payments/notifications", new { }),
        };

        var first = await Call();
        var second = await Call();
        var third = await Call();

        Assert.NotEqual(HttpStatusCode.TooManyRequests, first.Status);
        Assert.NotEqual(HttpStatusCode.TooManyRequests, second.Status);
        Assert.Equal(HttpStatusCode.TooManyRequests, third.Status);
        Assert.Equal("rate_limited", third.Code);
    }
}
