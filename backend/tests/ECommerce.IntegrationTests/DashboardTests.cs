using System.Net;
using System.Text.Json;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.AdministrationHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.InventoryHarness;

namespace ECommerce.IntegrationTests;

/// <summary>The dashboard figures (FR-DSH-01 to FR-DSH-07, AC-DSH-01 to AC-DSH-08), on a database of their own so every figure is exact.</summary>
public class DashboardTests : IAsyncLifetime
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly TestDatabase _own = new();

    public async ValueTask InitializeAsync()
    {
        await _own.InitializeAsync();
        await _own.NoDeliveryFeeAsync();
    }

    public async ValueTask DisposeAsync() => await _own.DisposeAsync();

    private static decimal Money(JsonElement json, string property) => json.GetProperty(property).GetDecimal();

    [Fact]
    public async Task A_new_store_shows_zeros_and_empty_lists()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();

        var summary = await app.DashboardAsync(admin);

        Assert.Equal((0m, 0m, 0m, 0, 0, 0), (Money(summary, "grossRevenue"), Money(summary, "refundedAmount"), Money(summary, "netRevenue"),
            summary.GetProperty("totalOrders").GetInt32(), summary.GetProperty("totalCustomers").GetInt32(),
            summary.GetProperty("ordersNeedingRefund").GetInt32()));
        Assert.Empty(summary.GetProperty("recentOrders").EnumerateArray());
        Assert.Empty(summary.GetProperty("lowStock").EnumerateArray());
        Assert.Empty(summary.GetProperty("bestSellers").EnumerateArray());
        var sales = await app.SalesAsync(admin);
        Assert.Equal(7, sales.Days().Count);
        Assert.All(sales.Days(), d => Assert.Equal((0m, 0m, 0m, 0), (Money(d, "grossRevenue"), Money(d, "refundedAmount"), Money(d, "netRevenue"), d.GetProperty("orderCount").GetInt32())));
    }

    [Fact]
    public async Task Every_figure_follows_the_rules_and_agrees_with_the_tables()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();

        // Collected: 3 x 100 and 2 x 50 in cash on delivery, 80 online. Refunded: 9 x 20 online, paid and then cancelled.
        await app.CollectedCashAsync(admin, 100m, quantity: 3);
        await app.CollectedCashAsync(admin, 50m, quantity: 2);
        await app.PlaceAsync(admin, 70m, quantity: 8);                              // cash, not yet delivered: no revenue
        var (_, cancelledCash) = await app.PlaceAsync(admin, 40m, quantity: 5);       // cancelled: not counted
        Assert.Equal(HttpStatusCode.OK, (await app.AdminCancelAsync(admin, cancelledCash)).Status);
        await app.PlaceAsync(admin, 60m, quantity: 4, method: "Electronic");         // waiting for payment: not counted
        await app.RefundedAsync(admin, 20m, quantity: 9);
        await app.PaidOnlineAsync(admin, 80m);
        var late = await app.LatePaymentAsync(admin, 90m);                           // charged after cancelling: owed, never revenue
        await app.StatusSetAsync(admin, (await app.PlaceAsync(admin, 10m)).Number, "Processing");

        var summary = await app.DashboardAsync(admin);

        Assert.Equal((300m + 100m + 180m + 80m, 180m, 300m + 100m + 80m), (Money(summary, "grossRevenue"), Money(summary, "refundedAmount"), Money(summary, "netRevenue")));
        // Orders: 2 delivered, 1 cash waiting, 1 online paid, 1 processing. The cancelled, the unpaid and the refunded are out.
        Assert.Equal(5, summary.GetProperty("totalOrders").GetInt32());
        Assert.Equal(9, summary.GetProperty("totalCustomers").GetInt32());
        Assert.Equal(1, summary.GetProperty("ordersNeedingRefund").GetInt32());
        Assert.Equal(9, summary.GetProperty("recentOrders").GetArrayLength());
        var recent = summary.GetProperty("recentOrders").EnumerateArray().ToList();
        Assert.Equal(recent.Select(o => o.GetProperty("placedAt").GetDateTime()).OrderDescending(), recent.Select(o => o.GetProperty("placedAt").GetDateTime()));
        Assert.Contains(recent, o => o.Text("orderNumber") == late && o.GetProperty("needsRefund").GetBoolean());

        // Best sellers: paid and not cancelled only: 3 + 2 units, then the 1 online and the 9 refunded are not both there.
        var sellers = summary.GetProperty("bestSellers").EnumerateArray().Select(s => s.GetProperty("unitsSold").GetInt32()).ToList();
        Assert.Equal([3, 2, 1], sellers);
        Assert.All(summary.GetProperty("bestSellers").EnumerateArray(), s => Assert.False(string.IsNullOrEmpty(s.Text("name"))));

        // The refund of a charge that was never revenue is recorded: the refund figure does not move, the owed count does.
        await app.RecordRefundAsync(admin, late);
        var after = await app.DashboardAsync(admin);
        Assert.Equal((180m, 0), (Money(after, "refundedAmount"), after.GetProperty("ordersNeedingRefund").GetInt32()));
        Assert.Equal(Money(summary, "grossRevenue"), Money(after, "grossRevenue"));

        // The same figures from the tables, by a statement that shares nothing with the service.
        await using var connection = new SqlConnection(_own.ConnectionString);
        await connection.OpenAsync(Token);
        async Task<decimal> Scalar(string sql)
        {
            await using var command = new SqlCommand(sql, connection);
            return Convert.ToDecimal(await command.ExecuteScalarAsync(Token), System.Globalization.CultureInfo.InvariantCulture);
        }

        Assert.Equal(Money(after, "grossRevenue"), await Scalar("SELECT COALESCE(SUM(GrandTotal), 0) FROM Orders WHERE PaidAtUtc IS NOT NULL"));
        Assert.Equal(Money(after, "refundedAmount"), await Scalar(
            "SELECT COALESCE(SUM(r.Amount), 0) FROM Refunds r JOIN PaymentAttempts a ON a.Id = r.PaymentAttemptId WHERE a.IsApplied = 1"));
        Assert.Equal(after.GetProperty("totalOrders").GetInt32(), await Scalar("SELECT COUNT(*) FROM Orders WHERE Status NOT IN ('Cancelled', 'PendingPayment')"));
        Assert.Equal(after.GetProperty("totalCustomers").GetInt32(), await Scalar(
            "SELECT COUNT(*) FROM AspNetUserRoles ur JOIN AspNetRoles r ON r.Id = ur.RoleId WHERE r.Name = 'Customer'"));
    }

    [Fact]
    public async Task Low_stock_is_at_or_below_the_threshold_emptiest_first_and_follows_the_setting()
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();
        var five = await app.NewStockedAsync(admin, 5);
        var six = await app.NewStockedAsync(admin, 6);
        var none = await app.NewStockedAsync(admin, 0);
        var three = await app.NewStockedAsync(admin, 3);

        var low = (await app.DashboardAsync(admin)).GetProperty("lowStock").EnumerateArray().ToList();

        Assert.Equal([none.Id(), three.Id(), five.Id()], low.Select(r => r.GetProperty("variantId").GetInt32()));
        Assert.DoesNotContain(low, r => r.GetProperty("variantId").GetInt32() == six.Id());
        // The same rows the inventory page lists under its low filter.
        var page = (await app.InventoryAsync(admin, "filter=low&pageSize=100")).Items().Select(r => r.GetProperty("variantId").GetInt32()).Order();
        Assert.Equal(low.Select(r => r.GetProperty("variantId").GetInt32()).Order(), page);

        await using (var db = app.Db())
        {
            await db.StoreSettings.ExecuteUpdateAsync(s => s.SetProperty(x => x.LowStockThreshold, 6), Token);
        }

        var wider = (await app.DashboardAsync(admin)).GetProperty("lowStock").EnumerateArray().Select(r => r.GetProperty("variantId").GetInt32());
        Assert.Contains(six.Id(), wider);
    }

    [Fact]
    public async Task The_series_counts_revenue_on_the_day_of_collection_and_refunds_on_the_day_they_are_recorded()
    {
        var clock = new SetTime(At("2026-12-19T10:00:00Z"));   // Saturday 12:00 in Jerusalem (UTC+2)
        await using var app = WithClock(_own, clock);
        var admin = await app.NewAdminAsync();

        var a = await app.CollectedCashAsync(admin, 100m);
        await app.SetTimesAsync(a, placed: At("2026-12-17T10:00:00Z"), paid: At("2026-12-18T21:59:59Z"));   // placed 17th, collected 18th 23:59:59
        var b = await app.CollectedCashAsync(admin, 50m);
        await app.SetTimesAsync(b, placed: At("2026-12-18T10:00:00Z"), paid: At("2026-12-18T22:00:00Z"));   // collected 19th 00:00:00
        var c = await app.CollectedCashAsync(admin, 30m);
        await app.SetTimesAsync(c, placed: At("2026-12-10T10:00:00Z"), paid: At("2026-12-12T21:59:59Z"));   // 12th: outside 7 days
        var e = await app.RefundedAsync(admin, 80m);
        await app.SetTimesAsync(e, placed: At("2026-12-15T09:00:00Z"), paid: At("2026-12-15T10:00:00Z"));
        await app.SetRefundTimeAsync(e, At("2026-12-19T08:00:00Z"));                                         // refunded on the 19th
        var (_, cancelled) = await app.PlaceAsync(admin, 15m);
        await app.AdminCancelAsync(admin, cancelled);
        await app.PlaceAsync(admin, 25m, method: "Electronic");                                            // unpaid: never counted
        await app.SetTimesAsync(cancelled, placed: At("2026-12-19T06:00:00Z"));

        var week = await app.SalesAsync(admin);
        var days = week.Days();

        Assert.Equal(["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"],
            days.Select(d => d.Text("date")));
        Assert.Equal([0m, 0m, 80m, 0m, 0m, 100m, 50m], days.Select(d => Money(d, "grossRevenue")));
        Assert.Equal([0m, 0m, 0m, 0m, 0m, 0m, 80m], days.Select(d => Money(d, "refundedAmount")));
        Assert.Equal([0m, 0m, 80m, 0m, 0m, 100m, -30m], days.Select(d => Money(d, "netRevenue")));
        Assert.Equal([0, 0, 0, 0, 1, 1, 0], days.Select(d => d.GetProperty("orderCount").GetInt32()));
        Assert.Equal((230m, 80m, 150m, 2), (Money(week, "grossRevenue"), Money(week, "refundedAmount"), Money(week, "netRevenue"), week.GetProperty("orderCount").GetInt32()));

        var month = await app.SalesAsync(admin, "?days=30");
        Assert.Equal(30, month.Days().Count);
        Assert.Equal((260m, 80m, 180m, 3), (Money(month, "grossRevenue"), Money(month, "refundedAmount"), Money(month, "netRevenue"), month.GetProperty("orderCount").GetInt32()));
        Assert.Equal(Money(month, "grossRevenue"), month.Days().Sum(d => Money(d, "grossRevenue")));
        Assert.Equal(Money(month, "netRevenue"), month.Days().Sum(d => Money(d, "netRevenue")));
        Assert.Equal("2026-11-20", month.Days()[0].Text("date"));

        // The headline is for all time (D1); here all of it is inside the 30 days.
        var summary = await app.DashboardAsync(admin);
        Assert.Equal((260m, 80m, 180m), (Money(summary, "grossRevenue"), Money(summary, "refundedAmount"), Money(summary, "netRevenue")));
    }

    [Theory]
    [InlineData("7")]
    [InlineData("0")]
    [InlineData("14")]
    [InlineData("31")]
    [InlineData("abc")]
    public async Task Only_seven_or_thirty_days_are_offered(string days)
    {
        await using var app = new AuthHarness(_own);
        var admin = await app.NewAdminAsync();

        var reply = await app.SendAsync(HttpMethod.Get, "admin/dashboard/sales?days=" + days, bearer: admin.AccessToken);

        Assert.Equal(days == "7" ? HttpStatusCode.OK : HttpStatusCode.BadRequest, reply.Status);
    }

    // The clocks of Israel change at 02:00: on Friday 27 March 2026 forward (a day of 23 hours) and on Sunday 25 October 2026 back (25 hours).
    [Theory]
    [InlineData("2026-12-19T10:00:00Z", "2026-12-17T21:59:59Z", "2026-12-17", "2026-12-17T22:00:00Z", "2026-12-18")]   // winter, UTC+2
    [InlineData("2026-07-10T10:00:00Z", "2026-07-08T20:59:59Z", "2026-07-08", "2026-07-08T21:00:00Z", "2026-07-09")]   // summer, UTC+3
    [InlineData("2026-03-30T10:00:00Z", "2026-03-27T20:59:59Z", "2026-03-27", "2026-03-27T21:00:00Z", "2026-03-28")]   // end of the 23-hour day
    [InlineData("2026-03-30T10:00:00Z", "2026-03-26T21:59:59Z", "2026-03-26", "2026-03-26T22:00:00Z", "2026-03-27")]   // start of the 23-hour day
    [InlineData("2026-10-28T10:00:00Z", "2026-10-25T21:59:59Z", "2026-10-25", "2026-10-25T22:00:00Z", "2026-10-26")]   // end of the 25-hour day
    [InlineData("2026-10-28T10:00:00Z", "2026-10-24T20:59:59Z", "2026-10-24", "2026-10-24T21:00:00Z", "2026-10-25")]   // start of the 25-hour day
    public async Task A_payment_belongs_to_the_Jerusalem_day_it_was_collected_on_either_side_of_midnight(
        string now, string before, string beforeDay, string after, string afterDay)
    {
        var clock = new SetTime(At(now));
        await using var app = WithClock(_own, clock);
        var admin = await app.NewAdminAsync();
        var number = await app.CollectedCashAsync(admin, 100m);

        async Task<string> DayOfRevenue(string instant)
        {
            await app.SetTimesAsync(number, paid: At(instant));
            var withMoney = (await app.SalesAsync(admin)).Days().Where(d => Money(d, "grossRevenue") == 100m).ToList();
            return Assert.Single(withMoney).Text("date");
        }

        Assert.Equal(beforeDay, await DayOfRevenue(before));
        Assert.Equal(afterDay, await DayOfRevenue(after));
    }

    [Theory]
    [InlineData("2026-04-05T10:00:00Z", "2026-03-07")]   // 30 days across the spring change
    [InlineData("2026-10-28T10:00:00Z", "2026-09-29")]   // 30 days across the autumn change
    [InlineData("2026-03-27T21:30:00Z", "2026-02-27")]   // 00:30 on 28 March in Jerusalem: today is the 28th
    public async Task A_window_across_a_change_of_clocks_has_every_day_once(string now, string first)
    {
        await using var app = WithClock(_own, new SetTime(At(now)));
        var admin = await app.NewAdminAsync();

        var days = (await app.SalesAsync(admin, "?days=30")).Days().Select(d => DateOnly.Parse(d.Text("date"))).ToList();

        Assert.Equal(30, days.Count);
        Assert.Equal(DateOnly.Parse(first), days[0]);
        Assert.Equal(days, Enumerable.Range(0, 30).Select(i => days[0].AddDays(i)));
    }

    [Fact]
    public async Task The_dashboard_is_answered_with_a_fixed_number_of_commands()
    {
        await using var app = new AuthHarness(_own, new() { ["Logging:LogLevel:Microsoft.EntityFrameworkCore.Database.Command"] = "Information" });
        var admin = await app.NewAdminAsync();
        await app.CollectedCashAsync(admin, 10m);
        await app.RefundedAsync(admin, 10m);
        int Commands() => app.Api.Logs.Count(line => line.Contains("Executed DbCommand", StringComparison.Ordinal));

        var before = Commands();
        await app.DashboardAsync(admin);
        var summary = Commands() - before;
        before = Commands();
        await app.SalesAsync(admin, "?days=30");
        var series = Commands() - before;
        for (var i = 0; i < 5; i++)
        {
            await app.CollectedCashAsync(admin, 10m);
        }

        before = Commands();
        await app.DashboardAsync(admin);
        var summaryLater = Commands() - before;
        before = Commands();
        await app.SalesAsync(admin, "?days=30");
        var seriesLater = Commands() - before;

        // More data, the same commands: no query per row.
        Assert.Equal((summary, series), (summaryLater, seriesLater));
        // 13 = the caller's session check and twelve reads (the order list is read in two steps since the memory-grant fix); 4 = the session check and three reads.
        Assert.Equal((13, 4), (summary, series));
    }
}
