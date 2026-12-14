using System.Net;
using System.Text.Json;
using ECommerce.Domain.Inventory;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>adminAdjustStock (T7) and adminListMovements.</summary>
public class StockAdjustmentTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private sealed record Stock(int Quantity, int Movements, int Moved, int Audits);

    private static async Task<Stock> StockOfAsync(AuthHarness app, int variantId)
    {
        await using var db = app.Db();
        var target = variantId.ToString(System.Globalization.CultureInfo.InvariantCulture);
        return new Stock(
            await db.InventoryItems.Where(i => i.VariantId == variantId).Select(i => i.Quantity).SingleAsync(Token),
            await db.StockMovements.CountAsync(m => m.VariantId == variantId, Token),
            await db.StockMovements.Where(m => m.VariantId == variantId).SumAsync(m => m.QuantityChange, Token),
            await db.AuditLogEntries.CountAsync(a => a.Action == "inventory.adjusted" && a.TargetId == target, Token));
    }

    /// <summary>Newest first: each line's figure follows from the one below it, down to nothing.</summary>
    private static void AssertReconciles(JsonElement history, int quantity)
    {
        var expected = quantity;
        foreach (var line in history.Items())
        {
            Assert.Equal(expected, line.Number("quantityAfter"));
            expected -= line.Number("quantityChange");
        }

        Assert.Equal(0, expected);
    }

    [Fact]
    public async Task A_signed_change_moves_the_stock_and_records_who_why_and_when()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 7)).Id();

        var added = Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, 10, "  Delivery from the supplier  "));
        var removed = Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, -3, "Broken in the store"));

        Assert.Equal((10, 17), (added.Number("quantityChange"), added.Number("quantityAfter")));
        Assert.Equal((-3, 14), (removed.Number("quantityChange"), removed.Number("quantityAfter")));
        Assert.Equal("Adjustment", added.GetProperty("type").GetString());
        Assert.Equal("Delivery from the supplier", added.GetProperty("note").GetString());
        Assert.Equal("Test Admin", added.GetProperty("actorName").GetString());
        Assert.EndsWith("Z", added.GetProperty("createdAt").GetString());
        Assert.Equal(new Stock(14, 3, 14, 2), await StockOfAsync(app, variant));

        var history = await app.HistoryAsync(admin, variant);
        Assert.Equal(["Adjustment", "Adjustment", "Initial"],
            history.Items().Select(line => line.GetProperty("type").GetString()));
        AssertReconciles(history, 14);
    }

    [Fact]
    public async Task Stock_never_goes_below_zero_and_a_refusal_leaves_nothing_behind()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 2)).Id();

        var tooMany = await app.AdjustAsync(admin, variant, -3);

        Assert.Equal(HttpStatusCode.Conflict, tooMany.Status);
        Assert.Equal("insufficient_stock", tooMany.Code);
        Assert.Equal(new Stock(2, 1, 2, 0), await StockOfAsync(app, variant));
        // Down to exactly zero is allowed.
        Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, -2));
        Assert.Equal(new Stock(0, 2, 0, 1), await StockOfAsync(app, variant));
    }

    [Theory]
    [InlineData(0, "A reason", "quantityChange")]
    [InlineData(1_000_001, "A reason", "quantityChange")]
    [InlineData(-1_000_001, "A reason", "quantityChange")]
    [InlineData(1, null, "note")]
    [InlineData(1, "", "note")]
    [InlineData(1, "   ", "note")]
    public async Task A_change_of_nothing_or_without_a_reason_is_refused(int change, string? note, string field)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 5)).Id();

        var reply = await app.AdjustAsync(admin, variant, change, note);

        Assert.Equal(HttpStatusCode.BadRequest, reply.Status);
        Assert.True(reply.Json.GetProperty("errors").TryGetProperty(field, out _), reply.Body);
        Assert.Equal(new Stock(5, 1, 5, 0), await StockOfAsync(app, variant));
    }

    [Fact]
    public async Task A_long_reason_a_missing_key_and_a_new_total_are_refused()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 5)).Id();
        var address = $"admin/inventory/{variant}/adjustments";
        Task<Reply> Send(object body) => app.SendAsync(HttpMethod.Post, address, body, admin.AccessToken);

        var replies = new[]
        {
            await app.AdjustAsync(admin, variant, 1, new string('x', 501)),
            await Send(new { quantityChange = 1, note = "No key" }),
            await Send(new { quantityChange = 1, note = "Empty key", clientRequestId = Guid.Empty }),
            // The contract takes a change. A total is not a field it knows.
            await Send(new { quantity = 20, note = "New total", clientRequestId = Guid.NewGuid() }),
            await Send(new { quantityChange = 1, quantity = 20, note = "Both", clientRequestId = Guid.NewGuid() }),
        };

        Assert.All(replies, reply => Assert.Equal(HttpStatusCode.BadRequest, reply.Status));
        Assert.Equal(new Stock(5, 1, 5, 0), await StockOfAsync(app, variant));
        Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, 1, new string('x', 500)));
    }

    [Fact]
    public async Task An_unknown_variant_is_not_found()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();

        var adjusted = await app.AdjustAsync(admin, int.MaxValue, 1);
        var history = await app.SendAsync(HttpMethod.Get, $"admin/inventory/{int.MaxValue}/movements", bearer: admin.AccessToken);

        Assert.Equal(HttpStatusCode.NotFound, adjusted.Status);
        Assert.Equal(HttpStatusCode.NotFound, history.Status);
    }

    /// <summary>T-INV-01.</summary>
    [Fact]
    public async Task The_same_request_again_returns_the_first_movement_and_changes_nothing()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 4)).Id();
        var key = Guid.NewGuid();

        var first = Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, -4, "Damaged", key));
        // The stock is gone now, and the retry must still be answered with what it did, not refused.
        var again = Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, -4, "Damaged", key));

        Assert.Equal(first.GetRawText(), again.GetRawText());
        Assert.Equal(new Stock(0, 2, 0, 1), await StockOfAsync(app, variant));
    }

    [Fact]
    public async Task The_same_request_many_times_at_once_changes_the_stock_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 50)).Id();

        for (var round = 1; round <= 5; round++)
        {
            var key = Guid.NewGuid();
            var replies = await Task.WhenAll(Enumerable.Range(0, 10)
                .Select(_ => app.AdjustAsync(admin, variant, -2, "Sent ten times", key)));

            Assert.All(replies, reply => Assert.Equal(HttpStatusCode.Created, reply.Status));
            Assert.Single(replies.Select(reply => reply.Json.GetProperty("id").GetInt64()).Distinct());
            Assert.Equal(new Stock(50 - (2 * round), 1 + round, 50 - (2 * round), round), await StockOfAsync(app, variant));
        }
    }

    [Theory]
    [InlineData(-3, "Damaged", false)]
    [InlineData(4, "Damaged", false)]
    [InlineData(-4, "Lost", false)]
    [InlineData(-4, "damaged", false)]
    [InlineData(-4, "Damaged", true)]
    public async Task The_same_key_for_a_different_request_is_refused_and_changes_nothing(
        int change, string note, bool anotherVariant)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 4)).Id();
        var other = (await app.NewStockedAsync(admin, 9)).Id();
        var key = Guid.NewGuid();
        Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, -4, "Damaged", key));

        // The first variant has nothing left: the answer is still about the key, not about the stock.
        var reply = await app.AdjustAsync(admin, anotherVariant ? other : variant, change, note, key);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, reply.Status);
        Assert.Equal("idempotency_key_reused", reply.Code);
        Assert.Equal(new Stock(0, 2, 0, 1), await StockOfAsync(app, variant));
        Assert.Equal(new Stock(9, 1, 9, 0), await StockOfAsync(app, other));
    }

    [Fact]
    public async Task Spaces_around_the_reason_do_not_make_it_a_different_request()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 4)).Id();
        var key = Guid.NewGuid();

        var first = Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, 1, "Found one", key));
        var again = Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, 1, "  Found one ", key));

        Assert.Equal(first.GetRawText(), again.GetRawText());
        Assert.Equal(new Stock(5, 2, 5, 1), await StockOfAsync(app, variant));
    }

    [Fact]
    public async Task Different_requests_with_one_key_at_once_apply_only_one()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var one = (await app.NewStockedAsync(admin, 20)).Id();
        var two = (await app.NewStockedAsync(admin, 20)).Id();

        for (var round = 1; round <= 5; round++)
        {
            var key = Guid.NewGuid();
            // Four different requests (two variants, two changes), three copies of each.
            var replies = await Task.WhenAll(Enumerable.Range(0, 12)
                .Select(i => app.AdjustAsync(admin, i % 2 == 0 ? one : two, i % 4 < 2 ? 1 : 2, "Sent at once", key)));

            var accepted = replies.Where(reply => reply.Status == HttpStatusCode.Created).ToList();
            Assert.Equal(3, accepted.Count);
            Assert.Single(accepted.Select(reply => reply.Json.GetProperty("id").GetInt64()).Distinct());
            Assert.Equal(9, replies.Count(reply => reply.Code == "idempotency_key_reused"));
            var (first, second) = (await StockOfAsync(app, one), await StockOfAsync(app, two));
            Assert.Equal(2 + round, first.Movements + second.Movements);
            Assert.Equal(round, first.Audits + second.Audits);
            Assert.Equal((first.Moved, second.Moved), (first.Quantity, second.Quantity));
        }
    }

    [Fact]
    public async Task Removals_at_once_take_only_what_is_there()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var second = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 7)).Id();

        var replies = await Task.WhenAll(Enumerable.Range(0, 30)
            .Select(i => app.AdjustAsync(i % 2 == 0 ? admin : second, variant, -1)));

        Assert.Equal(7, replies.Count(reply => reply.Status == HttpStatusCode.Created));
        Assert.Equal(23, replies.Count(reply => reply.Code == "insufficient_stock"));
        Assert.Equal(new Stock(0, 8, 0, 7), await StockOfAsync(app, variant));
        AssertReconciles(await app.HistoryAsync(admin, variant), 0);
    }

    [Fact]
    public async Task Changes_in_both_directions_at_once_all_count()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 100)).Id();
        var changes = Enumerable.Range(1, 40).Select(i => i % 2 == 0 ? i % 7 + 1 : -(i % 5 + 1)).ToList();

        var replies = await Task.WhenAll(changes.Select(change => app.AdjustAsync(admin, variant, change)));

        Assert.All(replies, reply => Assert.Equal(HttpStatusCode.Created, reply.Status));
        var total = 100 + changes.Sum();
        Assert.Equal(new Stock(total, 41, total, 40), await StockOfAsync(app, variant));
        AssertReconciles(await app.HistoryAsync(admin, variant), total);
    }

    [Fact]
    public async Task If_the_audit_entry_cannot_be_written_the_stock_does_not_change()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 9)).Id();
        var marker = "refuse-" + Guid.NewGuid().ToString("N")[..12];
        var constraint = "CK_Test_" + marker[7..];
        await using var db = app.Db();
        // Refuses only the audit entry of this test's note, so that other tests are not touched.
#pragma warning disable EF1002 // Both values are generated above.
        await db.Database.ExecuteSqlRawAsync(
            $"ALTER TABLE AuditLogEntries WITH NOCHECK ADD CONSTRAINT {constraint} CHECK (DetailsJson NOT LIKE '%{marker}%')", Token);
        try
        {
            var reply = await app.AdjustAsync(admin, variant, -4, marker);

            Assert.Equal(HttpStatusCode.InternalServerError, reply.Status);
            Assert.Equal(new Stock(9, 1, 9, 0), await StockOfAsync(app, variant));
        }
        finally
        {
            await db.Database.ExecuteSqlRawAsync($"ALTER TABLE AuditLogEntries DROP CONSTRAINT {constraint}", Token);
        }
#pragma warning restore EF1002
    }

    [Fact]
    public async Task History_is_paged_newest_first()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var variant = (await app.NewStockedAsync(admin, 1)).Id();
        for (var i = 1; i <= 4; i++)
        {
            Expect(HttpStatusCode.Created, await app.AdjustAsync(admin, variant, 1, $"Step {i}"));
        }

        var first = await app.HistoryAsync(admin, variant, "pageSize=2");
        var last = await app.HistoryAsync(admin, variant, "pageSize=2&page=3");

        Assert.Equal((5, 3), (first.Number("totalItems"), first.Number("totalPages")));
        Assert.Equal(["Step 4", "Step 3"], first.Items().Select(line => line.GetProperty("note").GetString()));
        Assert.Equal(nameof(StockMovementType.Initial), Assert.Single(last.Items()).GetProperty("type").GetString());
        Assert.Equal(100, (await app.HistoryAsync(admin, variant, "pageSize=1000")).Number("pageSize"));
    }
}
