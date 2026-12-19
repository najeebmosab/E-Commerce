using System.Net;
using System.Text.Json;
using ECommerce.Domain.Orders;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;

namespace ECommerce.IntegrationTests;

/// <summary>A clock a test sets to the instant it needs, in any year.</summary>
internal sealed class SetTime(DateTimeOffset now) : TimeProvider
{
    public DateTimeOffset Now { get; set; } = now;

    public override DateTimeOffset GetUtcNow() => Now;
}

/// <summary>Orders in known states and at known instants, for the figures of the administration stage.</summary>
internal static class AdministrationHarness
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public static DateTimeOffset At(string utc) =>
        DateTimeOffset.Parse(utc, System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AssumeUniversal);

    public static AuthHarness WithClock(TestDatabase database, SetTime clock) =>
        new(database, configureServices: services => services.AddSingleton<TimeProvider>(clock));

    /// <summary>Delivery free, so that the total of an order is exactly its price times its quantity.</summary>
    public static async Task NoDeliveryFeeAsync(this TestDatabase database)
    {
        await using var db = database.CreateContext();
        await db.StoreSettings.ExecuteUpdateAsync(s => s.SetProperty(x => x.DeliveryFee, 0m).SetProperty(x => x.FreeDeliveryThreshold, (decimal?)null), Token);
    }

    public static async Task<(Account Customer, string Number)> PlaceAsync(
        this AuthHarness app, Account admin, decimal price, int quantity = 1, string method = "CashOnDelivery", int stock = 50)
    {
        var (customer, _) = await app.ShopperAsync(admin, price, quantity, stock);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer), method)).Text("orderNumber");
        return (customer, number);
    }

    /// <summary>Cash order, delivered: collected on delivery.</summary>
    public static async Task<string> CollectedCashAsync(this AuthHarness app, Account admin, decimal price, int quantity = 1)
    {
        var (_, number) = await app.PlaceAsync(admin, price, quantity);
        foreach (var status in new[] { "Processing", "Shipped", "Delivered" })
        {
            await app.StatusSetAsync(admin, number, status);
        }

        return number;
    }

    /// <summary>Electronic order whose payment was confirmed.</summary>
    public static async Task<(Account Customer, string Number)> PaidOnlineAsync(
        this AuthHarness app, Account admin, decimal price, int quantity = 1)
    {
        var (customer, number) = await app.PlaceAsync(admin, price, quantity, "Electronic");
        await app.PlayAsync(customer, await app.SessionAsync(customer, number), "success");
        return (customer, number);
    }

    /// <summary>Paid, then cancelled by the administrator, then the refund recorded.</summary>
    public static async Task<string> RefundedAsync(this AuthHarness app, Account admin, decimal price, int quantity = 1)
    {
        var (_, number) = await app.PaidOnlineAsync(admin, price, quantity);
        Expect(HttpStatusCode.OK, await app.AdminCancelAsync(admin, number));
        await app.RecordRefundAsync(admin, number);
        return number;
    }

    public static async Task RecordRefundAsync(this AuthHarness app, Account admin, string number)
    {
        var view = await app.AdminViewAsync(admin, number);
        var attempt = view.GetProperty("attempts").EnumerateArray().Single(a => a.GetProperty("needsRefund").GetBoolean()).Id();
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Post, $"admin/orders/{number}/refunds",
            new { paymentAttemptId = attempt, note = "Refund" }, admin.AccessToken));
    }

    /// <summary>A charge that arrives after the customer cancelled: never revenue, a refund is owed.</summary>
    public static async Task<string> LatePaymentAsync(this AuthHarness app, Account admin, decimal price)
    {
        var (customer, number) = await app.PlaceAsync(admin, price, method: "Electronic");
        var session = await app.SessionAsync(customer, number);
        Expect(HttpStatusCode.OK, await app.CancelAsync(customer, number));
        await app.PlayAsync(customer, session, "success");
        return number;
    }

    public static async Task SetTimesAsync(
        this AuthHarness app, string number, DateTimeOffset? placed = null, DateTimeOffset? paid = null)
    {
        await using var db = app.Db();
        if (placed is { } p)
        {
            await db.Orders.Where(o => o.OrderNumber == number).ExecuteUpdateAsync(s => s.SetProperty(o => o.PlacedAtUtc, p.UtcDateTime), Token);
        }

        if (paid is { } c)
        {
            await db.Orders.Where(o => o.OrderNumber == number).ExecuteUpdateAsync(s => s.SetProperty(o => o.PaidAtUtc, c.UtcDateTime), Token);
        }
    }

    public static async Task SetRefundTimeAsync(this AuthHarness app, string number, DateTimeOffset at)
    {
        await using var db = app.Db();
        await db.Refunds.Where(r => db.Orders.Any(o => o.Id == r.OrderId && o.OrderNumber == number))
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.RecordedAtUtc, at.UtcDateTime), Token);
    }

    public static async Task<JsonElement> DashboardAsync(this AuthHarness app, Account admin, string? language = null) =>
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/dashboard", bearer: admin.AccessToken, language: language));

    public static async Task<JsonElement> SalesAsync(this AuthHarness app, Account admin, string query = "") =>
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "admin/dashboard/sales" + query, bearer: admin.AccessToken));

    public static List<JsonElement> Days(this JsonElement series) => series.GetProperty("days").EnumerateArray().ToList();
}
