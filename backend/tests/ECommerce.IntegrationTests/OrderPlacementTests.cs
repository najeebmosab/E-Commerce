using System.Net;
using System.Text.Json;
using ECommerce.Domain.Inventory;
using ECommerce.Infrastructure.Inventory;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

/// <summary>T1, placing an order (AC-CHK-05/06, AC-INV-05/06, AC-NFR-06, BR-CHK-01 to 05, BR-INV-02/03, BR-ORD-05).</summary>
public class OrderPlacementTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static async Task<int> StockAsync(AuthHarness app, int variantId)
    {
        await using var db = app.Db();
        return await db.InventoryItems.Where(i => i.VariantId == variantId).Select(i => i.Quantity).SingleAsync(Token);
    }

    [Fact]
    public async Task A_cash_on_delivery_order_is_confirmed_with_a_snapshot_an_invoice_and_an_emptied_cart()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 90m, quantity: 2, stock: 10);
        var address = await app.NewAddressAsync(customer);

        var order = await app.OrderedAsync(customer, address);

        Assert.Matches("^ORD-[0-9]{4,}$", order.Text("orderNumber"));
        Assert.Equal(("Confirmed", "Pending", "CashOnDelivery", true),
            (order.Text("status"), order.Text("paymentStatus"), order.Text("paymentMethod"), order.GetProperty("taxIncluded").GetBoolean()));
        Assert.Equal((180m, 0m, 30m, 210m, 18m, 32.03m),
            (order.Money("subtotal"), order.Money("discount"), order.Money("deliveryFee"), order.Money("total"), order.Money("taxRate"), order.Money("taxAmount")));
        Assert.Equal(JsonValueKind.Null, order.GetProperty("paymentExpiresAt").ValueKind);
        Assert.True(order.GetProperty("canCancel").GetBoolean());
        Assert.False(order.GetProperty("canPay").GetBoolean());
        Assert.True(order.GetProperty("hasInvoice").GetBoolean());
        var line = Assert.Single(order.Lines());
        Assert.Equal((item.Name, 2, 90m, 180m),
            (line.Text("productName"), line.GetProperty("quantity").GetInt32(), line.Money("unitPrice"), line.Money("lineTotal")));
        var shipTo = order.GetProperty("address");
        Assert.Equal(("Test Customer", "Haifa", "Ring twice"), (shipTo.Text("recipientName"), shipTo.Text("city"), shipTo.Text("notes")));
        Assert.Equal(["Confirmed"], order.GetProperty("timeline").EnumerateArray().Select(t => t.Text("status")));

        Assert.Equal(8, await StockAsync(app, item.VariantId));
        Assert.Empty((await app.CartAsync(customer)).Lines());
        await using var db = app.Db();
        var saved = await db.Orders.AsNoTracking().Include(o => o.Items).SingleAsync(o => o.OrderNumber == order.Text("orderNumber"), Token);
        Assert.Equal((customer.Email, "Test Customer"), (saved.CustomerEmail, saved.CustomerName));
        Assert.Equal(1, await db.StockMovements.CountAsync(m => m.OrderId == saved.Id && m.Type == StockMovementType.OrderPlaced && m.QuantityChange == -2 && m.QuantityAfter == 8, Token));
        Assert.Equal(1, await db.OrderStatusHistory.CountAsync(h => h.OrderId == saved.Id, Token));
        Assert.Equal(1, await db.Invoices.CountAsync(i => i.OrderId == saved.Id, Token));
        Assert.Equal(0, await db.PaymentAttempts.CountAsync(a => a.OrderId == saved.Id, Token));
        Assert.Null(saved.PaidAtUtc);
        Assert.Equal(item.Name, saved.Items.Single().ProductNameEn);
    }

    [Fact]
    public async Task An_electronic_order_waits_for_payment_for_thirty_minutes_and_has_no_invoice_yet()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var address = await app.NewAddressAsync(customer);
        var before = app.Api.Clock.GetUtcNow().UtcDateTime;

        var order = await app.OrderedAsync(customer, address, "Electronic");

        Assert.Equal(("PendingPayment", "Pending"), (order.Text("status"), order.Text("paymentStatus")));
        var deadline = order.GetProperty("paymentExpiresAt").GetDateTime().ToUniversalTime();
        Assert.InRange((deadline - before).TotalMinutes, 29.9, 30.2);
        Assert.True(order.GetProperty("canPay").GetBoolean());
        Assert.False(order.GetProperty("hasInvoice").GetBoolean());
        var invoice = await app.SendAsync(HttpMethod.Get, $"orders/{order.Text("orderNumber")}/invoice", bearer: customer.AccessToken);
        Assert.Equal(HttpStatusCode.NotFound, invoice.Status);
    }

    [Fact]
    public async Task The_invoice_is_the_orders_own_figures_and_is_marked_as_a_demonstration()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m);
        var order = await app.OrderedAsync(customer, await app.NewAddressAsync(customer));

        var invoice = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, $"orders/{order.Text("orderNumber")}/invoice", bearer: customer.AccessToken));

        Assert.Matches("^INV-[0-9]{6}$", invoice.Text("invoiceNumber"));
        Assert.True(invoice.GetProperty("isDemonstration").GetBoolean());
        Assert.Equal(JsonValueKind.Null, invoice.GetProperty("cancelledAt").ValueKind);
        Assert.Equal((customer.Email, 130m), (invoice.Text("customerEmail"), invoice.GetProperty("order").Money("total")));
        Assert.False(string.IsNullOrEmpty(invoice.Text("sellerName")));
        Assert.Equal(item.Name, invoice.GetProperty("order").Lines().Single().Text("productName"));
    }

    [Fact]
    public async Task The_same_key_places_one_order_and_replays_the_answer()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, quantity: 2, stock: 10);
        var address = await app.NewAddressAsync(customer);
        var key = Guid.NewGuid();

        var first = await app.OrderAsync(customer, address, key: key);
        var again = await app.PlaceAsync(customer, address, 230m, key: key);

        Assert.Equal(HttpStatusCode.Created, first.Status);
        Assert.Equal(HttpStatusCode.OK, again.Status);
        Assert.Equal(first.Json.Text("orderNumber"), again.Json.Text("orderNumber"));
        Assert.Equal(8, await StockAsync(app, item.VariantId));
        await using var db = app.Db();
        Assert.Equal(1, await db.Orders.CountAsync(o => o.IdempotencyKey == key, Token));
        // The cart is empty now, and a replay still answers.
        Assert.Equal(HttpStatusCode.OK, (await app.PlaceAsync(customer, address, 230m, key: key)).Status);
    }

    [Fact]
    public async Task The_same_key_with_a_different_request_is_refused()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var address = await app.NewAddressAsync(customer);
        var key = Guid.NewGuid();
        Expect(HttpStatusCode.Created, await app.OrderAsync(customer, address, key: key));

        foreach (var different in new[]
        {
            await app.PlaceAsync(customer, address, 130m, "Electronic", key: key),
            await app.PlaceAsync(customer, address, 131m, key: key),
            await app.PlaceAsync(customer, address + 1, 130m, key: key),
            await app.PlaceAsync(customer, address, 130m, coupon: "ANYTHING", key: key),
        })
        {
            Assert.Equal((HttpStatusCode.UnprocessableEntity, "idempotency_key_reused"), (different.Status, different.Code));
        }
    }

    [Fact]
    public async Task A_key_is_required_and_must_be_a_uuid()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var address = await app.NewAddressAsync(customer);

        var none = await app.PlaceAsync(customer, address, 130m, sendKey: false);
        var bad = await app.SendAsync(HttpMethod.Post, "orders", new { addressId = address, paymentMethod = "CashOnDelivery", expectedTotal = 130m },
            customer.AccessToken, headers: new() { ["Idempotency-Key"] = "not-a-uuid" });
        var empty = await app.PlaceAsync(customer, address, 130m, key: Guid.Empty);

        Assert.All(new[] { none, bad, empty }, r => Assert.Equal((HttpStatusCode.BadRequest, "idempotency_key_required"), (r.Status, r.Code)));
        Assert.Single((await app.CartAsync(customer)).Lines());
    }

    [Fact]
    public async Task Ten_requests_with_one_key_at_once_make_one_order()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, stock: 10);
        var address = await app.NewAddressAsync(customer);
        var key = Guid.NewGuid();

        var replies = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => app.PlaceAsync(customer, address, 130m, key: key)));

        Assert.Equal(1, replies.Count(r => r.Status == HttpStatusCode.Created));
        Assert.Equal(9, replies.Count(r => r.Status == HttpStatusCode.OK));
        Assert.Single(replies.Select(r => r.Json.Text("orderNumber")).Distinct());
        Assert.Equal(9, await StockAsync(app, item.VariantId));
        await using var db = app.Db();
        Assert.Equal(1, await db.Orders.CountAsync(o => o.IdempotencyKey == key, Token));
    }

    [Fact]
    public async Task Ten_customers_for_the_last_unit_make_one_order_and_never_oversell()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 3, price: 100m);
        var buyers = new List<(Account Customer, int Address)>();
        for (var i = 0; i < 10; i++)
        {
            var customer = await app.NewCustomerAsync();
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, 1));
            buyers.Add((customer, await app.NewAddressAsync(customer)));
        }

        await app.SetStockAsync(item.VariantId, 1);
        var replies = await Task.WhenAll(buyers.Select(b => app.PlaceAsync(b.Customer, b.Address, 130m)));

        Assert.Equal(1, replies.Count(r => r.Status == HttpStatusCode.Created));
        var losers = replies.Where(r => r.Status != HttpStatusCode.Created).ToList();
        Assert.All(losers, r => Assert.Equal((HttpStatusCode.Conflict, "out_of_stock"), (r.Status, r.Code)));
        Assert.Equal(9, losers.Count);
        var listed = losers[0].Json.GetProperty("lines").EnumerateArray().Single();
        Assert.Equal((item.VariantId, 1), (listed.GetProperty("variantId").GetInt32(), listed.GetProperty("requested").GetInt32()));
        Assert.Equal(0, await StockAsync(app, item.VariantId));
        await using var db = app.Db();
        Assert.Equal(1, await db.StockMovements.CountAsync(m => m.VariantId == item.VariantId && m.Type == StockMovementType.OrderPlaced, Token));
        Assert.Equal(1, await db.OrderItems.CountAsync(i => i.VariantId == item.VariantId, Token));
        for (var i = 0; i < buyers.Count; i++)
        {
            if (replies[i].Status != HttpStatusCode.Created)
            {
                Assert.Single((await app.CartAsync(buyers[i].Customer)).Lines());
            }
        }
    }

    [Fact]
    public async Task One_short_line_refuses_the_whole_order_and_changes_nothing()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var plenty = await app.NewOnSaleAsync(admin, stock: 10, price: 100m);
        var scarce = await app.NewOnSaleAsync(admin, stock: 10, price: 100m);
        var coupon = await app.NewCouponAsync(admin, usageLimit: 5);
        var customer = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, plenty.VariantId, 2));
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, scarce.VariantId, 3));
        var address = await app.NewAddressAsync(customer);
        var quote = await app.QuotedAsync(customer, coupon.Text("code"));
        await app.SetStockAsync(scarce.VariantId, 2);

        var refused = await app.PlaceAsync(customer, address, quote.Money("total"), coupon: coupon.Text("code"));

        Assert.Equal((HttpStatusCode.Conflict, "out_of_stock"), (refused.Status, refused.Code));
        var lines = refused.Json.GetProperty("lines").EnumerateArray().ToList();
        Assert.Equal([(scarce.VariantId, 3, 2)],
            lines.Select(l => (l.GetProperty("variantId").GetInt32(), l.GetProperty("requested").GetInt32(), l.GetProperty("available").GetInt32())));
        Assert.Equal((10, 2), (await StockAsync(app, plenty.VariantId), await StockAsync(app, scarce.VariantId)));
        Assert.Equal(2, (await app.CartAsync(customer)).Lines().Count);
        await using var db = app.Db();
        Assert.Equal(0, await db.Orders.CountAsync(o => o.CustomerEmail == customer.Email, Token));
        Assert.Equal(0, await db.Coupons.Where(c => c.Id == coupon.Id()).Select(c => c.RedeemedCount).SingleAsync(Token));
        Assert.Equal(0, await db.StockMovements.CountAsync(m => m.VariantId == plenty.VariantId && m.Type == StockMovementType.OrderPlaced, Token));
    }

    [Fact]
    public async Task Customers_ordering_overlapping_variants_in_opposite_orders_do_not_deadlock()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var a = await app.NewOnSaleAsync(admin, stock: 100, price: 50m);
        var b = await app.NewOnSaleAsync(admin, stock: 100, price: 50m);
        var buyers = new List<(Account Customer, int Address)>();
        for (var i = 0; i < 12; i++)
        {
            var customer = await app.NewCustomerAsync();
            var (first, second) = i % 2 == 0 ? (a, b) : (b, a);
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, first.VariantId, 1));
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, second.VariantId, 1));
            buyers.Add((customer, await app.NewAddressAsync(customer)));
        }

        var replies = await Task.WhenAll(buyers.Select(x => app.PlaceAsync(x.Customer, x.Address, 130m)));

        Assert.All(replies, r => Assert.True(r.Status == HttpStatusCode.Created, r.Body));
        Assert.Equal((88, 88), (await StockAsync(app, a.VariantId), await StockAsync(app, b.VariantId)));
    }

    [Fact]
    public async Task A_changed_price_returns_the_new_quote_and_no_order()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, stock: 5);
        var address = await app.NewAddressAsync(customer);
        var shown = (await app.QuotedAsync(customer)).Money("total");
        await app.SetPriceAsync(item.VariantId, 120m);

        var refused = await app.PlaceAsync(customer, address, shown);

        Assert.Equal((HttpStatusCode.Conflict, "total_changed"), (refused.Status, refused.Code));
        Assert.Equal((120m, 150m), (refused.Json.GetProperty("quote").Money("subtotal"), refused.Json.GetProperty("quote").Money("total")));
        Assert.Equal(5, await StockAsync(app, item.VariantId));
        Assert.Single((await app.CartAsync(customer)).Lines());
        Assert.Equal(HttpStatusCode.Created, (await app.PlaceAsync(customer, address, 150m)).Status);
    }

    [Fact]
    public async Task What_the_client_says_about_prices_or_the_total_is_not_trusted()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var address = await app.NewAddressAsync(customer);

        var cheap = await app.PlaceAsync(customer, address, 1m);
        var zero = await app.PlaceAsync(customer, address, 0m);
        var extra = await app.SendAsync(HttpMethod.Post, "orders",
            new { addressId = address, paymentMethod = "CashOnDelivery", expectedTotal = 130m, total = 1, status = "Delivered", unitPrice = 1 },
            customer.AccessToken, headers: Key());

        Assert.Equal("total_changed", cheap.Code);
        Assert.Equal("total_changed", zero.Code);
        Assert.Equal(HttpStatusCode.BadRequest, extra.Status);
        await using var db = app.Db();
        Assert.Equal(0, await db.Orders.CountAsync(o => o.CustomerEmail == customer.Email, Token));
    }

    [Fact]
    public async Task Missing_or_wrong_input_is_refused_before_anything_is_taken()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, stock: 5);
        var other = await app.NewCustomerAsync();
        var theirs = await app.NewAddressAsync(other);
        var empty = await app.NewCustomerAsync();
        var emptyAddress = await app.NewAddressAsync(empty);

        var bodyless = await app.SendAsync(HttpMethod.Post, "orders", new { }, customer.AccessToken, headers: Key());
        var wrongMethod = await app.SendAsync(HttpMethod.Post, "orders", new { addressId = 1, paymentMethod = "Bitcoin", expectedTotal = 1 }, customer.AccessToken, headers: Key());
        var notMine = await app.PlaceAsync(customer, theirs, 130m);
        var nothing = await app.PlaceAsync(empty, emptyAddress, 0m);

        Assert.Equal(HttpStatusCode.BadRequest, bodyless.Status);
        Assert.Equal(HttpStatusCode.BadRequest, wrongMethod.Status);
        Assert.Equal(HttpStatusCode.NotFound, notMine.Status);
        Assert.Equal((HttpStatusCode.Conflict, "cart_empty"), (nothing.Status, nothing.Code));
        await app.DeactivateAsync(item.VariantId);
        var mine = await app.NewAddressAsync(customer);
        var gone = await app.PlaceAsync(customer, mine, 130m);
        Assert.Equal((HttpStatusCode.Conflict, "cart_item_unavailable"), (gone.Status, gone.Code));
        Assert.Equal(5, await StockAsync(app, item.VariantId));
    }

    [Fact]
    public async Task Only_a_customer_places_orders()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var body = new { addressId = 1, paymentMethod = "CashOnDelivery", expectedTotal = 1m };

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Post, "orders", body, headers: Key())).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Post, "orders", body, admin.AccessToken, headers: Key())).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Get, "orders", bearer: admin.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Get, "orders")).Status);
    }

    [Fact]
    public async Task A_deactivated_customer_cannot_place_an_order()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, stock: 5);
        var address = await app.NewAddressAsync(customer);
        await using (var db = app.Db())
        {
            await db.Users.Where(u => u.Email == customer.Email).ExecuteUpdateAsync(s => s.SetProperty(u => u.IsActive, false), Token);
        }

        var refused = await app.PlaceAsync(customer, address, 130m);

        Assert.True(refused.Status is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden, refused.Body);
        Assert.Equal(5, await StockAsync(app, item.VariantId));
    }

    [Fact]
    public async Task A_coupon_is_counted_with_the_order_and_the_last_use_goes_to_one_customer()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 50, price: 100m);
        var coupon = await app.NewCouponAsync(admin, type: "Fixed", value: 20m, usageLimit: 1);
        var code = coupon.Text("code");
        var buyers = new List<(Account Customer, int Address, decimal Total)>();
        for (var i = 0; i < 2; i++)
        {
            var customer = await app.NewCustomerAsync();
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, 1));
            buyers.Add((customer, await app.NewAddressAsync(customer), (await app.QuotedAsync(customer, code)).Money("total")));
        }

        Assert.Equal(110m, buyers[0].Total);
        var replies = await Task.WhenAll(buyers.Select(b => app.PlaceAsync(b.Customer, b.Address, b.Total, coupon: code)));

        Assert.Equal(1, replies.Count(r => r.Status == HttpStatusCode.Created));
        var loser = replies.Single(r => r.Status != HttpStatusCode.Created);
        Assert.Contains((loser.Status, loser.Code), new (HttpStatusCode, string?)[] { (HttpStatusCode.UnprocessableEntity, "coupon_invalid"), (HttpStatusCode.Conflict, "coupon_unavailable") });
        await using var db = app.Db();
        Assert.Equal(1, (await db.Coupons.AsNoTracking().SingleAsync(c => c.Id == coupon.Id(), Token)).RedeemedCount);
        var redemption = await db.CouponRedemptions.AsNoTracking().SingleAsync(r => r.CouponId == coupon.Id(), Token);
        Assert.Equal(20m, redemption.DiscountAmount);
        Assert.Null(redemption.ReleasedAtUtc);
        var winner = replies.Single(r => r.Status == HttpStatusCode.Created).Json;
        Assert.Equal((code, 20m), (winner.Text("couponCode"), winner.Money("discount")));
        // The loser's stock went back with its transaction: 50 less the one order.
        Assert.Equal(49, await StockAsync(app, item.VariantId));
    }

    [Fact]
    public async Task A_coupon_edited_after_the_quote_is_not_applied_at_the_old_price()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, type: "Percent", value: 10m);
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var address = await app.NewAddressAsync(customer);
        var shown = (await app.QuotedAsync(customer, coupon.Text("code"))).Money("total");
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"admin/coupons/{coupon.Id()}",
            CouponBody(coupon.Text("code"), "Percent", 50m, rowVersion: coupon.Version()), admin.AccessToken));

        var changed = await app.PlaceAsync(customer, address, shown, coupon: coupon.Text("code"));

        Assert.Equal("total_changed", changed.Code);
        Assert.Equal(80m, changed.Json.GetProperty("quote").Money("total"));
    }

    [Fact]
    public async Task A_switched_off_coupon_is_refused_at_placement()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin);
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var address = await app.NewAddressAsync(customer);
        var shown = (await app.QuotedAsync(customer, coupon.Text("code"))).Money("total");
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"admin/coupons/{coupon.Id()}",
            CouponBody(coupon.Text("code"), isActive: false, rowVersion: coupon.Version()), admin.AccessToken));

        var refused = await app.PlaceAsync(customer, address, shown, coupon: coupon.Text("code"));

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "coupon_invalid", "inactive"), (refused.Status, refused.Code, refused.Reason()));
    }

    [Fact]
    public async Task An_order_is_unchanged_by_later_price_name_address_and_coupon_changes()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, type: "Percent", value: 10m);
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, quantity: 2, stock: 10);
        var address = await app.NewAddressAsync(customer);
        var order = await app.OrderedAsync(customer, address, coupon: coupon.Text("code"));
        var before = (await app.GetOrderAsync(customer, order.Text("orderNumber"))).Body;

        await app.SetPriceAsync(item.VariantId, 999m);
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"me/addresses/{address}",
            new { label = "Moved", recipientName = "Someone Else", phone = "1", city = "Elsewhere", street = "Other St", building = "9" }, customer.AccessToken));
        await using (var db = app.Db())
        {
            await db.Coupons.Where(c => c.Id == coupon.Id()).ExecuteUpdateAsync(s => s.SetProperty(x => x.Value, 90m), Token);
            await db.ProductTranslations.Where(t => t.Name == item.Name).ExecuteUpdateAsync(s => s.SetProperty(x => x.Name, "Renamed"), Token);
        }

        Assert.Equal(before, (await app.GetOrderAsync(customer, order.Text("orderNumber"))).Body);
        var invoice = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, $"orders/{order.Text("orderNumber")}/invoice", bearer: customer.AccessToken));
        Assert.Equal(order.Money("total"), invoice.GetProperty("order").Money("total"));
    }

    [Fact]
    public async Task A_failure_after_the_stock_is_taken_leaves_no_trace()
    {
        await using var app = new AuthHarness(database, configureServices: services =>
        {
            services.Remove(services.Single(d => d.ServiceType == typeof(IStockWriter)));
            services.AddScoped<IStockWriter>(p => new FailingStock(new StockWriter(p.GetRequiredService<AppDbContext>())));
        });
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 10, price: 100m);
        var other = await app.NewOnSaleAsync(admin, stock: 10, price: 100m);
        var coupon = await app.NewCouponAsync(admin, usageLimit: 3);
        var customer = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, 1));
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, other.VariantId, 1));
        var address = await app.NewAddressAsync(customer);
        var quote = await app.QuotedAsync(customer, coupon.Text("code"));

        var failed = await app.PlaceAsync(customer, address, quote.Money("total"), coupon: coupon.Text("code"));

        Assert.Equal(HttpStatusCode.InternalServerError, failed.Status);
        Assert.DoesNotContain("injected", failed.Body, StringComparison.Ordinal);
        Assert.Equal((10, 10), (await StockAsync(app, item.VariantId), await StockAsync(app, other.VariantId)));
        Assert.Equal(2, (await app.CartAsync(customer)).Lines().Count);
        await using var db = app.Db();
        Assert.Equal(0, await db.Orders.CountAsync(o => o.CustomerEmail == customer.Email, Token));
        Assert.Equal(0, await db.Coupons.Where(c => c.Id == coupon.Id()).Select(c => c.RedeemedCount).SingleAsync(Token));
        Assert.Equal(0, await db.StockMovements.CountAsync(m => (m.VariantId == item.VariantId || m.VariantId == other.VariantId) && m.Type == StockMovementType.OrderPlaced, Token));
    }

    [Fact]
    public async Task A_failure_after_the_coupon_is_taken_leaves_no_trace()
    {
        await using var app = new AuthHarness(database, configureServices: services =>
        {
            services.Remove(services.Single(d => d.ServiceType == typeof(ICouponWriter)));
            services.AddScoped<ICouponWriter>(p => new FailingCoupon(new CouponWriter(p.GetRequiredService<AppDbContext>())));
        });
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, usageLimit: 3);
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, stock: 10);
        var address = await app.NewAddressAsync(customer);
        var quote = await app.QuotedAsync(customer, coupon.Text("code"));

        var failed = await app.PlaceAsync(customer, address, quote.Money("total"), coupon: coupon.Text("code"));

        Assert.Equal(HttpStatusCode.InternalServerError, failed.Status);
        Assert.Equal(10, await StockAsync(app, item.VariantId));
        await using var db = app.Db();
        Assert.Equal(0, await db.Coupons.Where(c => c.Id == coupon.Id()).Select(c => c.RedeemedCount).SingleAsync(Token));
        Assert.Equal(0, await db.CouponRedemptions.CountAsync(r => r.CouponId == coupon.Id(), Token));
        Assert.Equal(0, await db.Orders.CountAsync(o => o.CustomerEmail == customer.Email, Token));
        Assert.Single((await app.CartAsync(customer)).Lines());
    }

    private sealed class FailingStock(IStockWriter inner) : IStockWriter
    {
        private int _calls;

        public async Task<int?> ChangeAsync(int variantId, int change, DateTime now, CancellationToken cancellationToken)
        {
            var after = await inner.ChangeAsync(variantId, change, now, cancellationToken);
            if (Interlocked.Increment(ref _calls) == 2)
            {
                throw new InvalidOperationException("injected");
            }

            return after;
        }
    }

    private sealed class FailingCoupon(ICouponWriter inner) : ICouponWriter
    {
        public async Task<bool> RedeemAsync(int couponId, ECommerce.Domain.Coupons.CouponType type, decimal value, decimal subtotal, DateTime now, CancellationToken cancellationToken)
        {
            await inner.RedeemAsync(couponId, type, value, subtotal, now, cancellationToken);
            throw new InvalidOperationException("injected");
        }
    }
}
