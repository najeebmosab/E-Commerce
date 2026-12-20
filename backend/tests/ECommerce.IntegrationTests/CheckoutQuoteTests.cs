using System.Net;
using ECommerce.Domain.Coupons;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;

namespace ECommerce.IntegrationTests;

/// <summary>The server's price of a cart (BR-PRC-02 to 06, BR-CHK-03, AC-CHK-03/04, AC-PRC-02 to 06).</summary>
public class CheckoutQuoteTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task A_quote_is_the_servers_price_with_delivery_and_tax_included()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 90m, quantity: 2);

        var quote = await app.QuotedAsync(customer);

        // 180 under the free threshold (300) pays the delivery fee of 30: 210 in all, of which 32.03 is tax (AC-PRC-04).
        Assert.Equal((180m, 0m, 30m, 210m), (quote.Money("subtotal"), quote.Money("discount"), quote.Money("deliveryFee"), quote.Money("total")));
        Assert.Equal((18m, 32.03m), (quote.Money("taxRate"), quote.Money("taxAmount")));
        Assert.True(quote.GetProperty("taxIncluded").GetBoolean());
        Assert.True(quote.GetProperty("paymentRequired").GetBoolean());
        Assert.Equal(System.Text.Json.JsonValueKind.Null, quote.GetProperty("couponCode").ValueKind);
        var line = Assert.Single(quote.Lines());
        Assert.Equal((item.VariantId, 2, 90m, 180m), (line.GetProperty("variantId").GetInt32(), line.GetProperty("quantity").GetInt32(), line.Money("unitPrice"), line.Money("lineTotal")));
    }

    [Fact]
    public async Task Delivery_is_free_from_the_threshold_exactly()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (below, _) = await app.ShopperAsync(admin, price: 299.99m);
        var (exact, _) = await app.ShopperAsync(admin, price: 300m);

        var low = await app.QuotedAsync(below);
        var high = await app.QuotedAsync(exact);

        Assert.Equal((30m, 329.99m), (low.Money("deliveryFee"), low.Money("total")));
        Assert.Equal((0m, 300m), (high.Money("deliveryFee"), high.Money("total")));
    }

    [Fact]
    public async Task The_client_cannot_name_a_price_a_total_or_a_tax()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);

        foreach (var body in new object[]
        {
            new { total = 1 }, new { subtotal = 1 }, new { discount = 99 }, new { deliveryFee = 0 }, new { taxRate = 0 },
            new { couponCode = "A", unitPrice = 0.01 }, new { lines = new[] { new { variantId = 1, unitPrice = 1 } } },
        })
        {
            var reply = await app.SendAsync(HttpMethod.Post, "checkout/quote", body, customer.AccessToken);
            Assert.Equal(HttpStatusCode.BadRequest, reply.Status);
        }

        Assert.Equal(130m, (await app.QuotedAsync(customer)).Money("total"));
    }

    [Fact]
    public async Task A_percentage_coupon_comes_off_the_goods_and_not_off_delivery()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, type: "Percent", value: 10m);
        var (customer, _) = await app.ShopperAsync(admin, price: 99.95m);

        var quote = await app.QuotedAsync(customer, coupon.Text("code"));

        // 10 % of 99.95 is 9.995, which rounds half up to 10.00.
        Assert.Equal((99.95m, 10m, 30m, 119.95m), (quote.Money("subtotal"), quote.Money("discount"), quote.Money("deliveryFee"), quote.Money("total")));
        Assert.Equal(coupon.Text("code"), quote.Text("couponCode"));
    }

    [Fact]
    public async Task A_fixed_coupon_is_capped_at_the_subtotal_and_delivery_is_still_charged()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, type: "Fixed", value: 500m);
        var (customer, _) = await app.ShopperAsync(admin, price: 120m);

        var quote = await app.QuotedAsync(customer, coupon.Text("code"));

        Assert.Equal((120m, 120m, 30m, 30m), (quote.Money("subtotal"), quote.Money("discount"), quote.Money("deliveryFee"), quote.Money("total")));
        Assert.True(quote.GetProperty("paymentRequired").GetBoolean());
    }

    [Fact]
    public async Task Free_delivery_is_judged_after_the_discount()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var tenPercent = await app.NewCouponAsync(admin, type: "Percent", value: 10m);
        var (customer, _) = await app.ShopperAsync(admin, price: 320m);
        var (richer, _) = await app.ShopperAsync(admin, price: 340m);

        var plain = await app.QuotedAsync(customer);
        var discounted = await app.QuotedAsync(customer, tenPercent.Text("code"));
        var stillFree = await app.QuotedAsync(richer, tenPercent.Text("code"));

        // 320 has free delivery, but 288 after the coupon does not; 340 less 34 is 306 and still does.
        Assert.Equal((0m, 320m), (plain.Money("deliveryFee"), plain.Money("total")));
        Assert.Equal((32m, 30m, 318m), (discounted.Money("discount"), discounted.Money("deliveryFee"), discounted.Money("total")));
        Assert.Equal((0m, 306m), (stillFree.Money("deliveryFee"), stillFree.Money("total")));
    }

    [Fact]
    public async Task A_coupon_code_is_found_whatever_its_case_and_spaces()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, value: 10m);
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);

        var quote = await app.QuotedAsync(customer, $"  {coupon.Text("code").ToLowerInvariant()} ");

        Assert.Equal(10m, quote.Money("discount"));
        Assert.Equal(coupon.Text("code"), quote.Text("couponCode"));
        Assert.Equal(0m, (await app.QuotedAsync(customer, "   ")).Money("discount"));
    }

    [Fact]
    public async Task A_coupon_that_cannot_be_used_says_why()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var now = DateTime.UtcNow;
        var inactive = await app.NewCouponAsync(admin, isActive: false);
        var later = await app.NewCouponAsync(admin, startsAt: now.AddDays(1), endsAt: now.AddDays(2));
        var over = await app.NewCouponAsync(admin, startsAt: now.AddDays(-2), endsAt: now.AddMinutes(-1));
        var big = await app.NewCouponAsync(admin, minSubtotal: 100.01m);
        var once = await app.NewCouponAsync(admin, usageLimit: 1);
        await app.SetRedeemedAsync(once.Id(), 1);
        var exact = await app.NewCouponAsync(admin, minSubtotal: 100m);

        var expected = new (string Code, string Reason)[]
        {
            ("NOSUCHCODE", "not_found"), (inactive.Text("code"), "inactive"), (later.Text("code"), "not_started"),
            (over.Text("code"), "expired"), (big.Text("code"), "below_minimum"), (once.Text("code"), "used_up"),
        };
        foreach (var (code, reason) in expected)
        {
            var reply = await app.QuoteAsync(customer, code);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, reply.Status);
            Assert.Equal("coupon_invalid", reply.Code);
            Assert.Equal(reason, reply.Reason());
        }

        // A minimum is met by the subtotal before the discount, and exactly meeting it is enough.
        Assert.Equal(10m, (await app.QuotedAsync(customer, exact.Text("code"))).Money("discount"));
        Assert.Equal(HttpStatusCode.BadRequest, (await app.QuoteAsync(customer, new string((char)88, 40))).Status);
    }

    [Fact]
    public async Task An_empty_cart_or_a_line_that_cannot_be_bought_is_refused()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var empty = await app.NewCustomerAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, quantity: 3, stock: 5);

        var none = await app.QuoteAsync(empty);
        Assert.Equal((HttpStatusCode.Conflict, "cart_empty"), (none.Status, none.Code));

        await app.SetStockAsync(item.VariantId, 2);
        var capped = await app.QuoteAsync(customer);
        Assert.Equal((HttpStatusCode.Conflict, "cart_item_unavailable"), (capped.Status, capped.Code));

        await app.SetStockAsync(item.VariantId, 5);
        await app.DeactivateAsync(item.VariantId);
        var gone = await app.QuoteAsync(customer);
        Assert.Equal((HttpStatusCode.Conflict, "cart_item_unavailable"), (gone.Status, gone.Code));
    }

    [Fact]
    public async Task A_price_that_changed_is_quoted_at_the_new_price()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m);
        await app.SetPriceAsync(item.VariantId, 150m);

        var quote = await app.QuotedAsync(customer);

        Assert.Equal((150m, 180m), (quote.Money("subtotal"), quote.Money("total")));
        Assert.Equal(100m, Assert.Single(quote.Lines()).Money("previousUnitPrice"));
    }

    [Fact]
    public async Task A_quote_changes_nothing()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, usageLimit: 5);
        var (customer, item) = await app.ShopperAsync(admin, price: 100m, quantity: 2, stock: 10);
        await using var db = app.Db();
        // This customer's orders only: tests share one database and run in parallel, so a count of every order is not stable.
        var customerId = await db.Users.Where(u => u.Email == customer.Email).Select(u => u.Id).SingleAsync(Token);
        var orders = await db.Orders.CountAsync(o => o.CustomerId == customerId, Token);

        for (var i = 0; i < 3; i++)
        {
            await app.QuotedAsync(customer, coupon.Text("code"));
        }

        Assert.Equal(0, await db.Coupons.Where(c => c.Id == coupon.Id()).Select(c => c.RedeemedCount).SingleAsync(Token));
        Assert.Equal(10, await db.InventoryItems.Where(i => i.VariantId == item.VariantId).Select(i => i.Quantity).SingleAsync(Token));
        Assert.Equal(orders, await db.Orders.CountAsync(o => o.CustomerId == customerId, Token));
        Assert.Equal(0, await db.CouponRedemptions.CountAsync(r => r.CouponId == coupon.Id(), Token));
    }

    [Fact]
    public async Task Only_a_customer_may_ask_for_a_quote()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Post, "checkout/quote", new { })).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.QuoteAsync(admin)).Status);
    }

    [Fact]
    public async Task Quotes_are_limited_per_customer()
    {
        await using var app = new AuthHarness(database, new() { ["RateLimiting:Policies:quote"] = "3" });
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var other = await app.NewCustomerAsync();

        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 4; i++)
        {
            statuses.Add((await app.QuoteAsync(customer)).Status);
        }

        Assert.Equal([HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.OK, HttpStatusCode.TooManyRequests], statuses);
        // The limit is the customer's own: another one is not slowed down by it.
        Assert.Equal(HttpStatusCode.Conflict, (await app.QuoteAsync(other)).Status);
    }
}

/// <summary>Store settings other than the seeded ones need a database of their own: tests share the default one.</summary>
public class CheckoutQuoteSettingsTests : IAsyncLifetime
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly TestDatabase _own = new();

    public async ValueTask InitializeAsync() => await _own.InitializeAsync();

    public async ValueTask DisposeAsync() => await _own.DisposeAsync();

    private async Task SetStoreAsync(decimal fee, decimal? threshold, decimal tax)
    {
        await using var db = _own.CreateContext();
        await db.StoreSettings.ExecuteUpdateAsync(set => set
            .SetProperty(s => s.DeliveryFee, fee).SetProperty(s => s.FreeDeliveryThreshold, threshold).SetProperty(s => s.TaxRate, tax), Token);
    }

    [Fact]
    public async Task A_zero_total_needs_no_payment()
    {
        await SetStoreAsync(fee: 0m, threshold: null, tax: 18m);
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, type: "Percent", value: 100m);
        var (customer, _) = await app.ShopperAsync(admin, price: 80m);

        var quote = await app.QuotedAsync(customer, coupon.Text("code"));

        Assert.Equal((80m, 80m, 0m, 0m, 0m), (quote.Money("subtotal"), quote.Money("discount"), quote.Money("deliveryFee"), quote.Money("total"), quote.Money("taxAmount")));
        Assert.False(quote.GetProperty("paymentRequired").GetBoolean());
    }

    [Fact]
    public async Task A_changed_tax_rate_and_fee_apply_to_the_next_quote()
    {
        await SetStoreAsync(fee: 12.50m, threshold: 1000m, tax: 17m);
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);

        var quote = await app.QuotedAsync(customer);

        Assert.Equal((12.5m, 112.5m, 17m, OrderMoneyTax(112.5m, 17m)), (quote.Money("deliveryFee"), quote.Money("total"), quote.Money("taxRate"), quote.Money("taxAmount")));
    }

    private static decimal OrderMoneyTax(decimal total, decimal rate) => ECommerce.Domain.Orders.OrderMoney.TaxIncluded(total, rate);
}
