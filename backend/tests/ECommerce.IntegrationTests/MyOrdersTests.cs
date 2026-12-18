using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Reading one's own orders (AC-ORD-02, AC-USR-06).</summary>
public class MyOrdersTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Orders_are_listed_newest_first_with_paging()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 20, price: 100m);
        var customer = await app.NewCustomerAsync();
        var address = await app.NewAddressAsync(customer);
        var numbers = new List<string>();
        for (var i = 0; i < 3; i++)
        {
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, i + 1));
            numbers.Add((await app.OrderedAsync(customer, address)).Text("orderNumber"));
        }

        var page = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "orders?page=1&pageSize=2", bearer: customer.AccessToken));
        var second = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "orders?page=2&pageSize=2", bearer: customer.AccessToken));

        Assert.Equal([numbers[2], numbers[1]], page.GetProperty("items").EnumerateArray().Select(o => o.Text("orderNumber")));
        Assert.Equal([numbers[0]], second.GetProperty("items").EnumerateArray().Select(o => o.Text("orderNumber")));
        Assert.Equal((3, 2), (page.GetProperty("totalItems").GetInt32(), page.GetProperty("totalPages").GetInt32()));
        var newest = page.GetProperty("items")[0];
        Assert.Equal((3, item.Name, "Confirmed"), (newest.GetProperty("itemCount").GetInt32(), newest.Text("firstItemName"), newest.Text("status")));
        Assert.Equal(HttpStatusCode.BadRequest, (await app.SendAsync(HttpMethod.Get, "orders?pageSize=101", bearer: customer.AccessToken)).Status);
    }

    [Fact]
    public async Task The_name_is_shown_in_the_requested_language_with_english_as_the_fallback()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, item) = await app.ShopperAsync(admin, price: 100m);
        await using (var db = app.Db())
        {
            var product = await db.ProductVariants.Where(v => v.Id == item.VariantId).Select(v => v.ProductId).SingleAsync(Token);
            db.ProductTranslations.Add(new ECommerce.Domain.Catalog.ProductTranslation { ProductId = product, LanguageCode = "ar", Name = "مصباح" });
            await db.SaveChangesAsync(Token);
        }

        var order = Expect(HttpStatusCode.Created, await app.OrderAsync(customer, await app.NewAddressAsync(customer), language: "ar"));

        Assert.Equal("مصباح", order.Lines().Single().Text("productName"));
        Assert.Equal("ar", await ScalarLanguageAsync(app, order.Text("orderNumber")));
        var hebrew = Expect(HttpStatusCode.OK, await app.GetOrderAsync(customer, order.Text("orderNumber"), "he"));
        Assert.Equal(item.Name, hebrew.Lines().Single().Text("productName"));
    }

    private static async Task<string> ScalarLanguageAsync(AuthHarness app, string orderNumber)
    {
        await using var db = app.Db();
        return await db.Orders.Where(o => o.OrderNumber == orderNumber).Select(o => o.LanguageCode).SingleAsync(Token);
    }

    [Fact]
    public async Task Another_customers_order_does_not_exist()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (owner, _) = await app.ShopperAsync(admin, price: 100m);
        var order = await app.OrderedAsync(owner, await app.NewAddressAsync(owner));
        var stranger = await app.NewCustomerAsync();
        var number = order.Text("orderNumber");

        Assert.Equal(HttpStatusCode.NotFound, (await app.GetOrderAsync(stranger, number)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(HttpMethod.Get, $"orders/{number}/invoice", bearer: stranger.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.GetOrderAsync(owner, "ORD-999999")).Status);
        Assert.Empty(Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "orders", bearer: stranger.AccessToken)).GetProperty("items").EnumerateArray());
        Assert.Equal(HttpStatusCode.Forbidden, (await app.GetOrderAsync(admin, number)).Status);
    }
}

/// <summary>A total of nothing is settled at once (AC-PRC-06, DEC-020). It needs its own store settings.</summary>
public class ZeroTotalOrderTests : IAsyncLifetime
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly TestDatabase _own = new();

    public async ValueTask InitializeAsync()
    {
        await _own.InitializeAsync();
        await using var db = _own.CreateContext();
        await db.StoreSettings.ExecuteUpdateAsync(
            s => s.SetProperty(x => x.DeliveryFee, 0m).SetProperty(x => x.FreeDeliveryThreshold, (decimal?)null), Token);
    }

    public async ValueTask DisposeAsync() => await _own.DisposeAsync();

    [Theory]
    [InlineData("CashOnDelivery")]
    [InlineData("Electronic")]
    public async Task A_full_discount_makes_a_confirmed_paid_order_without_a_payment_attempt(string method)
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var coupon = await app.NewCouponAsync(admin, type: "Percent", value: 100m);
        var (customer, item) = await app.ShopperAsync(admin, price: 80m, stock: 5);
        var address = await app.NewAddressAsync(customer);

        var order = Expect(HttpStatusCode.Created, await app.OrderAsync(customer, address, method, coupon.Text("code")));

        Assert.Equal(("Confirmed", "Paid", 0m, 0m), (order.Text("status"), order.Text("paymentStatus"), order.Money("total"), order.Money("taxAmount")));
        Assert.False(order.GetProperty("canPay").GetBoolean());
        Assert.Equal(JsonValueKind.Null, order.GetProperty("paymentExpiresAt").ValueKind);
        Assert.True(order.GetProperty("hasInvoice").GetBoolean());
        await using var db = app.Db();
        var saved = await db.Orders.AsNoTracking().SingleAsync(o => o.OrderNumber == order.Text("orderNumber"), Token);
        Assert.NotNull(saved.PaidAtUtc);
        Assert.Equal(0, await db.PaymentAttempts.CountAsync(a => a.OrderId == saved.Id, Token));
        Assert.Equal(4, await db.InventoryItems.Where(i => i.VariantId == item.VariantId).Select(i => i.Quantity).SingleAsync(Token));
        Assert.Equal(1, await db.Coupons.Where(c => c.Id == coupon.Id()).Select(c => c.RedeemedCount).SingleAsync(Token));
    }
}
