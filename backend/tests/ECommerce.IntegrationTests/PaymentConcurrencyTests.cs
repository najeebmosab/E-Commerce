using System.Net;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Payment, expiry, cancellation and notifications racing each other on one order (performance audit round 3). Every
/// round must end in one valid outcome and pass the reconciliation rules. Sandbox payments and synthetic data only.</summary>
public class PaymentConcurrencyTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static async Task<(Account Customer, string Number, string Session, decimal Total)> ElectronicAsync(
        AuthHarness app, Account admin, string? coupon = null)
    {
        var (customer, _) = await app.ShopperAsync(admin, price: 100m, quantity: 2, stock: 50);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic", coupon)).Text("orderNumber");
        var session = await app.SessionAsync(customer, number);
        return (customer, number, session, await app.TotalAsync(number));
    }

    [Fact]
    public async Task A_payment_a_cancellation_and_the_expiry_sweep_at_once_end_in_one_valid_state()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, usageLimit: 100);
        var numbers = new List<string>();
        var paid = 0;
        var cancelled = 0;
        for (var round = 0; round < 16; round++)
        {
            var (customer, number, session, total) = await ElectronicAsync(app, admin, coupon.Text("code"));
            numbers.Add(number);
            if (round % 2 == 1)
            {
                // Just past the window: the sweep and the payment race for the order.
                app.Api.Clock.Advance(TimeSpan.FromMinutes(31));
                customer = await app.RenewAsync(customer);
                admin = await app.RenewAsync(admin);
            }

            var pay = app.SignedAsync(PaymentHarness.Notification(session, "txn_" + Guid.NewGuid().ToString("N"), amount: total));
            var cancel = app.CancelAsync(customer, number);
            var sweep = app.SweepAsync();
            await Task.WhenAll(pay, cancel, sweep);
            var payReply = await pay;
            Assert.True((int)payReply.Status < 500, payReply.Body);

            await using var db = app.Db();
            var status = (await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == number, Token)).Status.ToString();
            Assert.Contains(status, new[] { "Confirmed", "Cancelled" });
            if (status == "Confirmed") { paid++; } else { cancelled++; }
        }

        // Stock, coupon counters, invoices and refunds (a charge that landed on a cancelled order is flagged) all reconcile.
        await app.AssertConsistentAsync(numbers, [coupon.Id()]);
        Assert.Equal(16, paid + cancelled);
    }

    [Fact]
    public async Task Many_sweeps_at_once_end_each_order_exactly_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, usageLimit: 100);
        var numbers = new List<string>();
        for (var i = 0; i < 12; i++)
        {
            numbers.Add((await ElectronicAsync(app, admin, coupon.Text("code"))).Number);
        }

        app.Api.Clock.Advance(TimeSpan.FromMinutes(31));
        var ended = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => app.SweepAsync()));

        Assert.Equal(12, ended.Sum());
        await using var db = app.Db();
        var ids = await db.Orders.Where(o => numbers.Contains(o.OrderNumber)).Select(o => o.Id.ToString()).ToListAsync(Token);
        Assert.Equal(12, await db.AuditLogEntries.CountAsync(a => a.Action == "order.expired" && ids.Contains(a.TargetId!), Token));
        Assert.Equal(0, (await db.Coupons.AsNoTracking().SingleAsync(c => c.Id == coupon.Id(), Token)).RedeemedCount);
        await app.AssertConsistentAsync(numbers, [coupon.Id()]);
    }

    [Fact]
    public async Task The_same_notification_sent_many_times_at_once_is_applied_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session, total) = await ElectronicAsync(app, admin);
        var eventId = Guid.NewGuid();

        var replies = await Task.WhenAll(Enumerable.Range(0, 12).Select(_ =>
            app.SignedAsync(PaymentHarness.Notification(session, "txn_same", amount: total, eventId: eventId))));

        Assert.All(replies, r => Assert.True((int)r.Status < 500, r.Body));
        var order = (await app.GetOrderAsync(customer, number)).Json;
        Assert.Equal(("Confirmed", "Paid"), (order.Status(), order.Payment()));
        await using var db = app.Db();
        var orderId = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        Assert.Equal(1, await db.PaymentAttempts.CountAsync(a => a.OrderId == orderId && a.IsApplied, Token));
        Assert.Equal(1, await db.Invoices.CountAsync(i => i.OrderId == orderId, Token));
        await app.AssertConsistentAsync([number], []);
    }

    [Fact]
    public async Task One_transaction_under_many_event_ids_at_once_charges_the_order_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, number, session, total) = await ElectronicAsync(app, admin);

        var replies = await Task.WhenAll(Enumerable.Range(0, 12).Select(_ =>
            app.SignedAsync(PaymentHarness.Notification(session, "txn_one", amount: total))));

        Assert.All(replies, r => Assert.True((int)r.Status < 500, r.Body));
        await using var db = app.Db();
        var orderId = await db.Orders.Where(o => o.OrderNumber == number).Select(o => o.Id).SingleAsync(Token);
        Assert.Equal(1, await db.PaymentAttempts.CountAsync(a => a.OrderId == orderId && a.IsApplied, Token));
        Assert.Equal(0, await db.PaymentAttempts.CountAsync(a => a.OrderId == orderId && a.NeedsRefund, Token));
        Assert.Equal("Paid", (await app.GetOrderAsync(customer, number)).Json.Payment());
        await app.AssertConsistentAsync([number], []);
    }

    [Fact]
    public async Task Payment_retries_with_one_key_give_one_session_and_new_keys_never_break_the_order()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m, quantity: 1, stock: 50);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic")).Text("orderNumber");

        var key = Guid.NewGuid();
        var same = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => app.StartPaymentAsync(customer, number, key)));
        Assert.All(same, r => Assert.True((int)r.Status < 500, r.Body));
        var sessions = same.Where(r => r.Status is HttpStatusCode.Created or HttpStatusCode.OK)
            .Select(r => r.Json.Text("sessionReference")).Distinct().ToList();
        Assert.Single(sessions);

        var fresh = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => app.StartPaymentAsync(customer, number)));
        Assert.All(fresh, r => Assert.True((int)r.Status < 500, r.Body));
        await using var db = app.Db();
        Assert.Equal("PendingPayment", (await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == number, Token)).Status.ToString());
        await app.AssertConsistentAsync([number], []);
    }

    [Fact]
    public async Task Checkouts_over_two_variants_with_a_limited_coupon_never_oversell_or_overuse()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var a = await app.NewOnSaleAsync(admin, stock: 6, price: 50m);
        var b = await app.NewOnSaleAsync(admin, stock: 6, price: 70m);
        var coupon = await app.NewCouponAsync(admin, usageLimit: 5);
        var buyers = new List<(Account Customer, int Address)>();
        for (var i = 0; i < 14; i++)
        {
            var c = await app.NewCustomerAsync();
            Expect(HttpStatusCode.OK, await app.AddAsync(c, a.VariantId, 1));
            Expect(HttpStatusCode.OK, await app.AddAsync(c, b.VariantId, 1));
            buyers.Add((c, await app.NewAddressAsync(c)));
        }

        var replies = await Task.WhenAll(buyers.Select((x, i) =>
            app.OrderContestingCouponAsync(x.Customer, x.Address, i % 2 == 0 ? "CashOnDelivery" : "Electronic", coupon.Text("code"))));

        Assert.All(replies, r => Assert.True((int)r.Status < 500, r.Body));
        var created = replies.Where(r => r.Status == HttpStatusCode.Created).Select(r => r.Json.Text("orderNumber")).ToList();
        Assert.InRange(created.Count, 1, 6);
        await using var db = app.Db();
        Assert.True(await db.InventoryItems.Where(i => i.VariantId == a.VariantId || i.VariantId == b.VariantId).AllAsync(i => i.Quantity >= 0, Token));
        var redeemed = (await db.Coupons.AsNoTracking().SingleAsync(c => c.Id == coupon.Id(), Token)).RedeemedCount;
        Assert.InRange(redeemed, 0, 5);
        Assert.Equal(created.Count, redeemed);
        await app.AssertConsistentAsync(created, [coupon.Id()]);
    }
}
