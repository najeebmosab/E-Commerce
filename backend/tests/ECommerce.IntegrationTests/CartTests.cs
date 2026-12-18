using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Guest preview, the customer's cart and the merge (BR-CART-01 to 04, AC-CART-02 to 05).</summary>
public class CartTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static Task<Reply> PreviewAsync(AuthHarness app, params object[] items) =>
        app.SendAsync(HttpMethod.Post, "cart/preview", new { items });

    private static async Task<Sellable[]> SellableAsync(AuthHarness app, params int[] stock)
    {
        var admin = await app.NewAdminAsync();
        var made = new List<Sellable>();
        foreach (var quantity in stock)
        {
            made.Add(await app.NewOnSaleAsync(admin, quantity, price: 100));
        }

        return [.. made];
    }

    [Fact]
    public async Task A_guest_cart_is_priced_by_the_server_and_nothing_is_stored()
    {
        // A database of its own: the check that no cart was created must not see carts that other tests make at the same time.
        await using var own = new TestDatabase();
        await own.InitializeAsync();
        await using var app = new AuthHarness(own);
        var products = await SellableAsync(app, 5, 2, 0);
        var (a, b, soldOut) = (products[0], products[1], products[2]);
        await using var db = app.Db();
        var carts = await db.Carts.CountAsync(Token);
        var settings = await db.StoreSettings.AsNoTracking().SingleAsync(Token);

        var cart = Expect(HttpStatusCode.OK,
            await PreviewAsync(app, Line(a.VariantId, 1), Line(b.VariantId, 3), Line(soldOut.VariantId, 1)));

        var lines = cart.Lines();
        Assert.Equal(["none", "quantity_capped", "unavailable"], lines.Select(l => l.Text("issue")));
        Assert.Equal((100m, 100m, a.Name), (lines[0].Money("unitPrice"), lines[0].Money("lineTotal"), lines[0].Text("productName")));
        Assert.Equal((3, 2), (lines[1].GetProperty("quantity").GetInt32(), lines[1].GetProperty("availableQuantity").GetInt32()));
        Assert.Equal(0m, lines[2].Money("lineTotal"));
        Assert.StartsWith("/api/v1/media/", lines[0].GetProperty("image").Text("url"), StringComparison.Ordinal);
        Assert.Equal(400m, cart.Money("subtotal"));
        // 400 is past the free delivery threshold of 300.
        Assert.Equal((0m, 400m), (cart.Money("deliveryFee"), cart.Money("total")));
        Assert.Equal(JsonValueKind.Null, cart.GetProperty("freeDeliveryRemaining").ValueKind);
        Assert.False(cart.GetProperty("canCheckout").GetBoolean());
        Assert.Equal(carts, await db.Carts.CountAsync(Token));

        var small = Expect(HttpStatusCode.OK, await PreviewAsync(app, Line(a.VariantId, 1)));
        Assert.Equal(settings.DeliveryFee, small.Money("deliveryFee"));
        Assert.Equal(settings.FreeDeliveryThreshold - 100, small.Money("freeDeliveryRemaining"));
        Assert.Equal(100 + settings.DeliveryFee, small.Money("total"));
        Assert.True(small.GetProperty("canCheckout").GetBoolean());

        var empty = Expect(HttpStatusCode.OK, await PreviewAsync(app));
        Assert.Equal((0m, 0m, false), (empty.Money("total"), empty.Money("deliveryFee"), empty.GetProperty("canCheckout").GetBoolean()));
    }

    [Fact]
    public async Task A_price_or_an_impossible_quantity_from_the_client_is_refused()
    {
        await using var app = new AuthHarness(database);
        var a = (await SellableAsync(app, 5))[0];
        var customer = await app.NewCustomerAsync();
        object priced = new { variantId = a.VariantId, quantity = 1, unitPrice = 0.01 };

        var refused = new[]
        {
            await PreviewAsync(app, priced),
            await app.SendAsync(HttpMethod.Post, "cart/items", priced, customer.AccessToken),
            await app.MergeAsync(customer, Guid.NewGuid(), priced),
            await PreviewAsync(app, Line(a.VariantId, 0)),
            await PreviewAsync(app, Line(a.VariantId, -1)),
            await PreviewAsync(app, Line(a.VariantId, 1000)),
            await PreviewAsync(app, Enumerable.Range(1, 51).Select(i => Line(i, 1)).ToArray()),
            await app.AddAsync(customer, a.VariantId, 0),
            await app.SendAsync(HttpMethod.Post, "cart/merge", new { items = Array.Empty<object>() }, customer.AccessToken),
            await app.MergeAsync(customer, Guid.Empty, Line(a.VariantId, 1)),
            await PreviewAsync(app, new object[] { null! }),
            await app.MergeAsync(customer, Guid.NewGuid(), Line(a.VariantId, 1), null!),
        };

        Assert.All(refused, r => Assert.Equal((HttpStatusCode.BadRequest, "validation_failed"), (r.Status, r.Code)));
        Assert.Empty((await app.CartAsync(customer)).Lines());
    }

    [Fact]
    public async Task A_product_that_was_never_on_sale_gives_nothing_away()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var draft = await app.NewOnSaleAsync(admin, 5, price: 77, publish: false);
        var customer = await app.NewCustomerAsync();

        var cart = Expect(HttpStatusCode.OK, await PreviewAsync(app, Line(draft.VariantId, 1), Line(int.MaxValue, 1)));
        var added = await app.AddAsync(customer, draft.VariantId);

        var line = Assert.Single(cart.Lines());
        Assert.Equal(("unavailable", "", "", 0m, 0), (line.Text("issue"), line.Text("productName"), line.Text("productSlug"),
            line.Money("unitPrice"), line.GetProperty("availableQuantity").GetInt32()));
        Assert.Equal(JsonValueKind.Null, line.GetProperty("image").ValueKind);
        Assert.Equal((HttpStatusCode.NotFound, "not_found"), (added.Status, added.Code));
        var unknown = await app.AddAsync(customer, int.MaxValue);
        Assert.Equal(HttpStatusCode.NotFound, unknown.Status);
    }

    [Fact]
    public async Task A_customer_adds_changes_and_removes_and_the_totals_follow()
    {
        await using var app = new AuthHarness(database);
        var products = await SellableAsync(app, 5, 5);
        var (a, b) = (products[0].VariantId, products[1].VariantId);
        var customer = await app.NewCustomerAsync();

        Expect(HttpStatusCode.OK, await app.AddAsync(customer, a, 2));
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, b));
        var cart = Expect(HttpStatusCode.OK, await app.AddAsync(customer, a));
        Assert.Equal([(a, 3), (b, 1)], cart.Held());
        Assert.Equal(400m, cart.Money("subtotal"));

        var tooMany = await app.AddAsync(customer, a, 3);
        Assert.Equal((HttpStatusCode.Conflict, "quantity_exceeds_stock"), (tooMany.Status, tooMany.Code));
        var over = await app.SendAsync(HttpMethod.Put, $"cart/items/{a}", new { quantity = 6 }, customer.AccessToken);
        Assert.Equal((HttpStatusCode.Conflict, "quantity_exceeds_stock"), (over.Status, over.Code));
        foreach (var quantity in new[] { 0, -2 })
        {
            var bad = await app.SendAsync(HttpMethod.Put, $"cart/items/{a}", new { quantity }, customer.AccessToken);
            Assert.Equal(HttpStatusCode.BadRequest, bad.Status);
        }

        // Setting is naturally idempotent.
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"cart/items/{a}", new { quantity = 5 }, customer.AccessToken));
        cart = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"cart/items/{a}", new { quantity = 5 }, customer.AccessToken));
        Assert.Equal([(a, 5), (b, 1)], cart.Held());

        var removed = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Delete, $"cart/items/{a}", bearer: customer.AccessToken));
        var again = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Delete, $"cart/items/{a}", bearer: customer.AccessToken));
        Assert.Equal([(b, 1)], removed.Held());
        Assert.Equal([(b, 1)], again.Held());
        Assert.Equal(HttpStatusCode.NotFound,
            (await app.SendAsync(HttpMethod.Put, $"cart/items/{a}", new { quantity = 1 }, customer.AccessToken)).Status);
    }

    [Fact]
    public async Task A_cart_follows_the_account_and_is_its_owners_alone()
    {
        await using var app = new AuthHarness(database);
        var a = (await SellableAsync(app, 5))[0].VariantId;
        var owner = await app.NewCustomerAsync();
        var other = await app.NewCustomerAsync();
        var admin = await app.NewAdminAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(owner, a, 2));

        // A second sign-in is a second device (AC-CART-04).
        var second = await app.LoginAsync(owner.Email);
        Assert.Equal([(a, 2)], (await app.CartAsync(owner with { AccessToken = second.AccessToken })).Held());
        Assert.Empty((await app.CartAsync(other)).Lines());
        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Delete, $"cart/items/{a}", bearer: other.AccessToken));
        Assert.Equal(HttpStatusCode.NotFound,
            (await app.SendAsync(HttpMethod.Put, $"cart/items/{a}", new { quantity = 1 }, other.AccessToken)).Status);
        Assert.Equal([(a, 2)], (await app.CartAsync(owner)).Held());

        foreach (var (method, path, body) in new (HttpMethod, string, object?)[]
        {
            (HttpMethod.Get, "cart", null),
            (HttpMethod.Post, "cart/items", Line(a, 1)),
            (HttpMethod.Put, $"cart/items/{a}", new { quantity = 1 }),
            (HttpMethod.Delete, $"cart/items/{a}", null),
            (HttpMethod.Post, "cart/merge", new { mergeKey = Guid.NewGuid(), items = new[] { Line(a, 1) } }),
        })
        {
            var asAdmin = await app.SendAsync(method, path, body, admin.AccessToken);
            Assert.Equal((HttpStatusCode.Forbidden, "forbidden"), (asAdmin.Status, asAdmin.Code));
            Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(method, path, body)).Status);
        }

        await using var db = app.Db();
        var adminId = await db.Users.Where(u => u.Email == admin.Email).Select(u => u.Id).SingleAsync(Token);
        Assert.False(await db.Carts.AnyAsync(c => c.CustomerId == adminId, Token));
    }

    [Fact]
    public async Task Prices_and_stock_are_read_again_every_time()
    {
        await using var app = new AuthHarness(database);
        var products = await SellableAsync(app, 5, 5);
        var (a, b) = (products[0].VariantId, products[1].VariantId);
        var customer = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, a, 4));
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, b));

        await app.SetPriceAsync(a, 120);
        var changed = (await app.CartAsync(customer)).Lines()[0];
        Assert.Equal(("price_changed", 120m, 100m, 480m), (changed.Text("issue"), changed.Money("unitPrice"),
            changed.Money("previousUnitPrice"), changed.Money("lineTotal")));
        Assert.True((await app.CartAsync(customer)).GetProperty("canCheckout").GetBoolean());

        // Setting the quantity says the new price has been seen.
        var seen = Expect(HttpStatusCode.OK, await app.SendAsync(
            HttpMethod.Put, $"cart/items/{a}", new { quantity = 4 }, customer.AccessToken));
        Assert.Equal("none", seen.Lines()[0].Text("issue"));

        await app.SetStockAsync(a, 2);
        await app.DeactivateAsync(b);
        var short_ = await app.CartAsync(customer);
        Assert.Equal(["quantity_capped", "unavailable"], short_.Lines().Select(l => l.Text("issue")));
        // The cart keeps what the customer chose until they change it, and checkout waits (AC-CART-05).
        Assert.Equal([(a, 4), (b, 1)], short_.Held());
        Assert.False(short_.GetProperty("canCheckout").GetBoolean());
        var gone = await app.AddAsync(customer, b);
        Assert.Equal((HttpStatusCode.Conflict, "cart_item_unavailable"), (gone.Status, gone.Code));
        var still = await app.SendAsync(HttpMethod.Put, $"cart/items/{b}", new { quantity = 1 }, customer.AccessToken);
        Assert.Equal((HttpStatusCode.Conflict, "quantity_exceeds_stock"), (still.Status, still.Code));
    }

    [Fact]
    public async Task A_merge_adds_quantities_and_the_same_merge_again_changes_nothing()
    {
        await using var app = new AuthHarness(database);
        var products = await SellableAsync(app, 10, 10);
        var (a, b) = (products[0].VariantId, products[1].VariantId);
        var customer = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, a));
        var key = Guid.NewGuid();

        var first = Expect(HttpStatusCode.OK, await app.MergeAsync(customer, key, Line(a, 2), Line(b, 1)));
        var repeat = Expect(HttpStatusCode.OK, await app.MergeAsync(customer, key, Line(a, 2), Line(b, 1)));
        // The approved contract: the key decides, even when the lines differ.
        var other = Expect(HttpStatusCode.OK, await app.MergeAsync(customer, key, Line(b, 5)));

        Assert.Equal([(a, 3), (b, 1)], first.GetProperty("cart").Held());
        Assert.Empty(first.GetProperty("adjustments").EnumerateArray());
        Assert.Equal([(a, 3), (b, 1)], repeat.GetProperty("cart").Held());
        Assert.Equal([(a, 3), (b, 1)], other.GetProperty("cart").Held());

        // Signing in again does not add twice (AC-CART-03).
        var again = await app.LoginAsync(customer.Email);
        var later = Expect(HttpStatusCode.OK, await app.MergeAsync(
            customer with { AccessToken = again.AccessToken }, key, Line(a, 2), Line(b, 1)));
        Assert.Equal([(a, 3), (b, 1)], later.GetProperty("cart").Held());
    }

    [Fact]
    public async Task A_merge_is_capped_at_the_stock_drops_what_cannot_be_bought_and_says_so()
    {
        await using var app = new AuthHarness(database);
        var products = await SellableAsync(app, 2, 5, 0);
        var (a, b, soldOut) = (products[0].VariantId, products[1].VariantId, products[2].VariantId);
        var customer = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, a));

        // AC-CART-03: guest {A:2, B:1} with account {A:1}, A has 2.
        var merged = Expect(HttpStatusCode.OK,
            await app.MergeAsync(customer, Guid.NewGuid(), Line(a, 2), Line(b, 1), Line(soldOut, 1), Line(int.MaxValue, 1)));

        Assert.Equal([(a, 2), (b, 1)], merged.GetProperty("cart").Held());
        Assert.Equal(
            [(a, "capped", 2), (soldOut, "removed", 0), (int.MaxValue, "removed", 0)],
            merged.GetProperty("adjustments").EnumerateArray()
                .Select(x => (x.GetProperty("variantId").GetInt32(), x.Text("reason"), x.GetProperty("quantity").GetInt32())));
        Assert.Equal(products[0].Name, merged.GetProperty("adjustments")[0].Text("productName"));
    }

    [Fact]
    public async Task Parallel_merges_add_once_and_parallel_additions_never_pass_the_stock()
    {
        await using var app = new AuthHarness(database);
        var products = await SellableAsync(app, 5, 50);
        var (a, b) = (products[0].VariantId, products[1].VariantId);
        var customer = await app.NewCustomerAsync();
        var key = Guid.NewGuid();

        // No cart exists yet: the requests also race to create it.
        var merges = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ => app.MergeAsync(customer, key, Line(b, 3))));
        Assert.All(merges, r => Assert.Equal(HttpStatusCode.OK, r.Status));
        Assert.Equal([(b, 3)], (await app.CartAsync(customer)).Held());

        var adds = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => app.AddAsync(customer, a)));
        Assert.Equal(5, adds.Count(r => r.Status == HttpStatusCode.OK));
        Assert.All(adds.Where(r => r.Status != HttpStatusCode.OK), r => Assert.Equal("quantity_exceeds_stock", r.Code));
        Assert.Equal([(b, 3), (a, 5)], (await app.CartAsync(customer)).Held());
    }

    [Fact]
    public async Task The_cart_speaks_the_language_of_the_request()
    {
        await using var app = new AuthHarness(database);
        var a = (await SellableAsync(app, 5))[0];
        await using (var db = app.Db())
        {
            db.ProductTranslations.Add(new() { ProductId = a.ProductId, LanguageCode = "he", Name = "מנורה" });
            await db.SaveChangesAsync(Token);
        }

        var customer = await app.NewCustomerAsync();
        Expect(HttpStatusCode.OK, await app.AddAsync(customer, a.VariantId));

        Assert.Equal("מנורה", (await app.CartAsync(customer, "he")).Lines()[0].Text("productName"));
        Assert.Equal(a.Name, (await app.CartAsync(customer, "ar")).Lines()[0].Text("productName"));
    }

    [Fact]
    public async Task The_guest_preview_has_its_own_limit()
    {
        await using var app = new AuthHarness(database, new() { ["RateLimiting:Policies:cart-preview"] = "2" });

        await PreviewAsync(app);
        await PreviewAsync(app);
        var third = await PreviewAsync(app);

        Assert.Equal((HttpStatusCode.TooManyRequests, "rate_limited"), (third.Status, third.Code));
    }

    [Fact]
    public async Task A_cart_costs_the_same_few_commands_however_many_lines_it_has()
    {
        await using var app = new AuthHarness(database, new()
        {
            ["Logging:LogLevel:Microsoft.EntityFrameworkCore.Database.Command"] = "Information",
        });
        var products = await SellableAsync(app, 5, 5, 5);
        var customer = await app.NewCustomerAsync();
        foreach (var product in products)
        {
            Expect(HttpStatusCode.OK, await app.AddAsync(customer, product.VariantId));
        }

        const string executed = "Executed DbCommand";
        var before = app.Api.Logs.Count(line => line.Contains(executed, StringComparison.Ordinal));
        Assert.Equal(3, (await app.CartAsync(customer)).Lines().Count);
        var commands = app.Api.Logs.Count(line => line.Contains(executed, StringComparison.Ordinal)) - before;

        // One of them is the session check of every signed-in request.
        Assert.InRange(commands, 1, 5);
    }
}
