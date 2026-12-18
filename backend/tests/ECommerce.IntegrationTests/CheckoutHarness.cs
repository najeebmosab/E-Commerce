using System.Net;
using System.Text.Json;
using ECommerce.Domain.Coupons;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Quotes, coupons and what a checkout test needs around them.</summary>
internal static class CheckoutHarness
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public static Task<Reply> QuoteAsync(this AuthHarness app, Account customer, string? coupon = null) =>
        app.SendAsync(HttpMethod.Post, "checkout/quote", coupon is null ? new { } : new { couponCode = coupon }, customer.AccessToken);

    public static async Task<JsonElement> QuotedAsync(this AuthHarness app, Account customer, string? coupon = null) =>
        Expect(HttpStatusCode.OK, await app.QuoteAsync(customer, coupon));

    public static string NewCode() => "T" + Guid.NewGuid().ToString("N")[..12].ToUpperInvariant();

    public static object CouponBody(
        string code, string type = "Percent", decimal value = 10m, decimal? minSubtotal = null, int? usageLimit = null,
        DateTime? startsAt = null, DateTime? endsAt = null, bool isActive = true, string? rowVersion = null) =>
        new
        {
            code, type, value, minSubtotal, usageLimit,
            startsAt = startsAt ?? DateTime.UtcNow.AddDays(-1),
            endsAt = endsAt ?? DateTime.UtcNow.AddDays(30),
            isActive, rowVersion,
        };

    public static async Task<JsonElement> NewCouponAsync(
        this AuthHarness app, Account admin, string? code = null, string type = "Percent", decimal value = 10m,
        decimal? minSubtotal = null, int? usageLimit = null, DateTime? startsAt = null, DateTime? endsAt = null,
        bool isActive = true) =>
        Expect(HttpStatusCode.Created, await app.SendAsync(
            HttpMethod.Post, "admin/coupons",
            CouponBody(code ?? NewCode(), type, value, minSubtotal, usageLimit, startsAt, endsAt, isActive), admin.AccessToken));

    /// <summary>A customer with a one-line cart of the given price.</summary>
    public static async Task<(Account Customer, Sellable Item)> ShopperAsync(
        this AuthHarness app, Account admin, decimal price, int quantity = 1, int stock = 50)
    {
        var item = await app.NewOnSaleAsync(admin, stock, price);
        var customer = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, item.VariantId, quantity));
        return (customer, item);
    }

    public static async Task SetRedeemedAsync(this AuthHarness app, int couponId, int redeemed)
    {
        await using var db = app.Db();
        await db.Coupons.Where(c => c.Id == couponId)
            .ExecuteUpdateAsync(set => set.SetProperty(c => c.RedeemedCount, redeemed), Token);
    }

    public static string Reason(this Reply reply) => reply.Json.GetProperty("reason").GetString()!;
}
