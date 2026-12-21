using System.Net;
using System.Text.Json;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Addresses and orders for tests.</summary>
internal static class OrderHarness
{
    public static async Task<int> NewAddressAsync(this AuthHarness app, Account customer, string label = "Home") =>
        Expect(HttpStatusCode.Created, await app.SendAsync(HttpMethod.Post, "me/addresses", new
        {
            label, recipientName = "Test Customer", phone = "+972 50 000 0000", city = "Haifa", street = "HaNamal 12",
            building = "3", postalCode = "3100001", notes = "Ring twice",
        }, customer.AccessToken)).Id();

    public static Task<Reply> PlaceAsync(
        this AuthHarness app, Account customer, int addressId, decimal expectedTotal, string method = "CashOnDelivery",
        string? coupon = null, Guid? key = null, string? language = null, bool sendKey = true) =>
        app.SendAsync(HttpMethod.Post, "orders", new { addressId, paymentMethod = method, couponCode = coupon, expectedTotal },
            customer.AccessToken, language: language,
            headers: sendKey ? new() { ["Idempotency-Key"] = (key ?? Guid.NewGuid()).ToString() } : null);

    /// <summary>Quotes the cart, then orders exactly what was quoted, as the checkout page does.</summary>
    public static async Task<Reply> OrderAsync(
        this AuthHarness app, Account customer, int addressId, string method = "CashOnDelivery", string? coupon = null,
        Guid? key = null, string? language = null)
    {
        var quote = await app.QuotedAsync(customer, coupon);
        return await app.PlaceAsync(customer, addressId, quote.Money("total"), method, coupon, key, language);
    }

    /// <summary>
    /// Like <see cref="OrderAsync"/> for a contested coupon: a customer who quotes after the last use was taken gets the
    /// quote's own <c>coupon_invalid</c> refusal, which is returned as the reply instead of failing the helper. Any other
    /// quote outcome is still asserted to be OK.
    /// </summary>
    public static async Task<Reply> OrderContestingCouponAsync(
        this AuthHarness app, Account customer, int addressId, string method, string coupon)
    {
        var quote = await app.QuoteAsync(customer, coupon);
        if (quote.Status == HttpStatusCode.UnprocessableEntity && quote.Code == "coupon_invalid")
        {
            return quote;
        }

        return await app.PlaceAsync(customer, addressId, Expect(HttpStatusCode.OK, quote).Money("total"), method, coupon);
    }

    public static async Task<JsonElement> OrderedAsync(
        this AuthHarness app, Account customer, int addressId, string method = "CashOnDelivery", string? coupon = null) =>
        Expect(HttpStatusCode.Created, await app.OrderAsync(customer, addressId, method, coupon));

    public static Task<Reply> GetOrderAsync(this AuthHarness app, Account customer, string orderNumber, string? language = null) =>
        app.SendAsync(HttpMethod.Get, $"orders/{orderNumber}", bearer: customer.AccessToken, language: language);

    public static Dictionary<string, string> Key() => new() { ["Idempotency-Key"] = Guid.NewGuid().ToString() };
}
