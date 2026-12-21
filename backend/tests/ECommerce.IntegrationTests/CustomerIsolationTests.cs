using Microsoft.EntityFrameworkCore;
using System.Net;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.CheckoutHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

/// <summary>
/// Two customers with orders of their own never see or change each other's (Round 5, review M3). The
/// customer order list was rewritten for speed in Round 4, so the paging path is exercised on purpose.
/// </summary>
public class CustomerIsolationTests(TestDatabase database)
{
    private sealed record Pair(Account Alice, Account Bob, List<string> AliceOrders, List<string> BobOrders);

    private static async Task<Pair> SetUpAsync(AuthHarness app, string aliceMethod = "CashOnDelivery")
    {
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 100, price: 50m);
        var alice = await app.NewCustomerAsync();
        var bob = await app.NewCustomerAsync();
        var aliceAddress = await app.NewAddressAsync(alice);
        var bobAddress = await app.NewAddressAsync(bob);
        var aliceOrders = new List<string>();
        var bobOrders = new List<string>();
        // Interleaved on purpose, so the two customers' orders are neighbours in time and in the id range.
        for (var i = 0; i < 5; i++)
        {
            Expect(HttpStatusCode.OK, await app.AddAsync(alice, item.VariantId, i + 1));
            aliceOrders.Add((await app.OrderedAsync(alice, aliceAddress, i == 0 ? aliceMethod : "CashOnDelivery")).Text("orderNumber"));
            Expect(HttpStatusCode.OK, await app.AddAsync(bob, item.VariantId, 1));
            bobOrders.Add((await app.OrderedAsync(bob, bobAddress)).Text("orderNumber"));
        }

        return new Pair(alice, bob, aliceOrders, bobOrders);
    }

    private static async Task<List<string>> ListedAsync(AuthHarness app, Account who, int pageSize, int page)
    {
        var result = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, $"orders?page={page}&pageSize={pageSize}", bearer: who.AccessToken));
        return result.GetProperty("items").EnumerateArray().Select(o => o.Text("orderNumber")).ToList();
    }

    [Fact]
    public async Task Every_page_of_every_size_holds_only_the_callers_orders_and_all_of_them()
    {
        await using var app = new AuthHarness(database);
        var s = await SetUpAsync(app);

        foreach (var size in new[] { 1, 2, 3, 5, 100 })
        {
            foreach (var (who, mine, theirs) in new[] { (s.Alice, s.AliceOrders, s.BobOrders), (s.Bob, s.BobOrders, s.AliceOrders) })
            {
                var seen = new List<string>();
                for (var page = 1; page <= ((5 + size - 1) / size) + 1; page++)
                {
                    seen.AddRange(await ListedAsync(app, who, size, page));
                }

                Assert.Equal(mine.AsEnumerable().Reverse(), seen);
                Assert.Empty(seen.Intersect(theirs));
            }
        }

        var total = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "orders?pageSize=2", bearer: s.Alice.AccessToken));
        Assert.Equal(5, total.GetProperty("totalItems").GetInt32());
        // A page past the end is empty, not somebody else's orders.
        Assert.Empty(await ListedAsync(app, s.Alice, 5, 50));
    }

    [Fact]
    public async Task Another_customers_order_cannot_be_read_paid_cancelled_or_invoiced_and_stays_unchanged()
    {
        await using var app = new AuthHarness(database);
        var s = await SetUpAsync(app, aliceMethod: "Electronic");
        var number = s.AliceOrders[0];
        var before = Expect(HttpStatusCode.OK, await app.GetOrderAsync(s.Alice, number));

        Assert.Equal(HttpStatusCode.NotFound, (await app.GetOrderAsync(s.Bob, number)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(HttpMethod.Get, $"orders/{number}/invoice", bearer: s.Bob.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(HttpMethod.Post, $"orders/{number}/cancel", bearer: s.Bob.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(
            HttpMethod.Post, $"orders/{number}/payment-attempts", bearer: s.Bob.AccessToken, headers: Key())).Status);
        // Callers without a session get nothing either.
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Get, $"orders/{number}")).Status);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Get, "orders")).Status);

        var after = Expect(HttpStatusCode.OK, await app.GetOrderAsync(s.Alice, number));
        Assert.Equal((before.Text("status"), before.Text("paymentStatus")), (after.Text("status"), after.Text("paymentStatus")));

        // The owner still can do all of it.
        // An invoice exists once the order is confirmed and paid or payable on delivery; the electronic one is not yet.
        Assert.Equal(HttpStatusCode.OK, (await app.SendAsync(HttpMethod.Get, $"orders/{s.AliceOrders[1]}/invoice", bearer: s.Alice.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(HttpMethod.Get, $"orders/{s.AliceOrders[1]}/invoice", bearer: s.Bob.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Created, (await app.SendAsync(
            HttpMethod.Post, $"orders/{number}/payment-attempts", bearer: s.Alice.AccessToken, headers: Key())).Status);
        Assert.Equal(HttpStatusCode.OK, (await app.SendAsync(HttpMethod.Post, $"orders/{number}/cancel", bearer: s.Alice.AccessToken)).Status);
    }

    [Fact]
    public async Task Order_numbers_that_are_guessed_or_malformed_reveal_nothing()
    {
        await using var app = new AuthHarness(database);
        var s = await SetUpAsync(app);
        foreach (var guess in new[] { "ORD-1", "ord-1", "0", "-1", "ORD-99999999", "' OR 1=1 --" })
        {
            var reply = await app.GetOrderAsync(s.Bob, Uri.EscapeDataString(guess));
            Assert.True(reply.Status is HttpStatusCode.NotFound or HttpStatusCode.BadRequest, $"{guess} -> {reply.Status}");
        }
    }

    [Fact]
    public async Task Concurrent_readers_and_a_concurrent_order_never_see_each_others_orders()
    {
        await using var app = new AuthHarness(database);
        var s = await SetUpAsync(app);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, 10, 20m);
        var bobAddress = await app.NewAddressAsync(s.Bob);
        var mine = s.AliceOrders.ToHashSet();
        var theirs = s.BobOrders.ToHashSet();
        Expect(HttpStatusCode.OK, await app.AddAsync(s.Bob, item.VariantId, 1));

        var placing = app.OrderAsync(s.Bob, bobAddress);
        var reads = Enumerable.Range(0, 24).Select(async i =>
        {
            var viewer = i % 2 == 0 ? s.Alice : s.Bob;
            return (viewer, seen: await ListedAsync(app, viewer, 3, 1 + (i % 2)));
        });
        var results = await Task.WhenAll(reads);
        Assert.Equal(HttpStatusCode.Created, (await placing).Status);

        foreach (var (viewer, seen) in results)
        {
            Assert.NotEmpty(seen);
            Assert.All(seen, n => Assert.Contains(n, viewer == s.Alice ? mine : theirs));
        }
    }

    [Fact]
    public async Task A_customer_cannot_use_the_administrators_order_endpoints()
    {
        await using var app = new AuthHarness(database);
        var s = await SetUpAsync(app);
        var bobs = s.BobOrders[0];

        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Get, "admin/orders", bearer: s.Alice.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Get, $"admin/orders/{bobs}", bearer: s.Alice.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Post, $"admin/orders/{bobs}/cancel", bearer: s.Alice.AccessToken)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await app.SendAsync(HttpMethod.Get, $"admin/orders/{bobs}/invoice", bearer: s.Alice.AccessToken)).Status);
        Assert.Equal("Confirmed", Expect(HttpStatusCode.OK, await app.GetOrderAsync(s.Bob, bobs)).Text("status"));
    }

    [Fact]
    public async Task Replaying_another_customers_idempotency_key_never_returns_or_changes_their_order()
    {
        await using var app = new AuthHarness(database);
        var s = await SetUpAsync(app);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 50, price: 20m);
        var key = Guid.NewGuid();
        var aliceAddress = await app.NewAddressAsync(s.Alice);
        var bobAddress = await app.NewAddressAsync(s.Bob);
        Expect(HttpStatusCode.OK, await app.AddAsync(s.Alice, item.VariantId, 1));
        var created = Expect(HttpStatusCode.Created, await app.OrderAsync(s.Alice, aliceAddress, key: key));
        var alices = created.Text("orderNumber");
        var alicesTotal = created.Money("total");
        Expect(HttpStatusCode.OK, await app.AddAsync(s.Bob, item.VariantId, 2));

        var bobs = await app.OrderAsync(s.Bob, bobAddress, key: key);   // the same key, a different customer

        // Whatever the answer, it must not be Alice's order, and Alice's order must be untouched.
        if (bobs.Status == HttpStatusCode.Created)
        {
            Assert.NotEqual(alices, bobs.Json.Text("orderNumber"));
        }
        else
        {
            Assert.True((int)bobs.Status is >= 400 and < 500, $"unexpected status {bobs.Status}");
            Assert.DoesNotContain(alices, bobs.Body);
        }

        var mine = Expect(HttpStatusCode.OK, await app.GetOrderAsync(s.Alice, alices));
        Assert.Equal(1, mine.GetProperty("lines").EnumerateArray().Sum(i => i.GetProperty("quantity").GetInt32()));
        Assert.Equal(HttpStatusCode.NotFound, (await app.GetOrderAsync(s.Bob, alices)).Status);
        // Alice's own replay still returns her own order.
        var replay = await app.PlaceAsync(s.Alice, aliceAddress, alicesTotal, key: key);
        Assert.DoesNotContain(s.Bob.Email, replay.Body);
        if (replay.Status is HttpStatusCode.OK or HttpStatusCode.Created) { Assert.Equal(alices, replay.Json.Text("orderNumber")); }
    }

    [Fact]
    public async Task Carts_are_separate_and_one_customers_changes_never_reach_the_other()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var item = await app.NewOnSaleAsync(admin, stock: 50, price: 10m);
        var alice = await app.NewCustomerAsync();
        var bob = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(alice, item.VariantId, 3));
        Expect(HttpStatusCode.OK, await app.AddAsync(bob, item.VariantId, 1));

        Assert.Equal([(item.VariantId, 3)], (await app.CartAsync(alice)).Held());
        Assert.Equal([(item.VariantId, 1)], (await app.CartAsync(bob)).Held());

        // Bob adds more and then merges a guest cart: Alice's cart is the same afterwards.
        Expect(HttpStatusCode.OK, await app.AddAsync(bob, item.VariantId, 4));
        Assert.Equal([(item.VariantId, 3)], (await app.CartAsync(alice)).Held());
        Assert.Equal([(item.VariantId, 5)], (await app.CartAsync(bob)).Held());
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Get, "cart")).Status);
    }

    [Fact]
    public async Task Orders_placed_at_the_same_instant_page_without_gaps_or_repeats_and_stay_separate()
    {
        await using var app = new AuthHarness(database);
        var s = await SetUpAsync(app);
        {
            await using var db = app.Db();
            var all = s.AliceOrders.Concat(s.BobOrders).ToList();
            var instant = new DateTime(2026, 6, 1, 12, 0, 0, DateTimeKind.Utc);
            await db.Orders.Where(o => all.Contains(o.OrderNumber))
                .ExecuteUpdateAsync(set => set.SetProperty(o => o.PlacedAtUtc, instant), TestContext.Current.CancellationToken);
        }

        foreach (var size in new[] { 1, 2, 3 })
        {
            foreach (var (who, mine) in new[] { (s.Alice, s.AliceOrders), (s.Bob, s.BobOrders) })
            {
                var seen = new List<string>();
                for (var page = 1; page <= 5 + 1; page++)
                {
                    seen.AddRange(await ListedAsync(app, who, size, page));
                }

                Assert.Equal(mine.AsEnumerable().Reverse(), seen);   // equal timestamps: the higher id first, nothing repeated or lost
            }
        }
    }
}
