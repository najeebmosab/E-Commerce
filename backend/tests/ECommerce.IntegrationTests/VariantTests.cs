using System.Net;
using System.Text.Json;
using ECommerce.Domain.Inventory;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

public class VariantTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static object Option(string name, params string[] values) =>
        new { name = Text(name), values = values.Select(value => new { name = Text(value) }).ToArray() };

    private static Task<Reply> SetOptions(AuthHarness app, Account admin, JsonElement product, params object[] options) =>
        app.SendAsync(HttpMethod.Put, $"admin/products/{product.Id()}/options",
            new { options, rowVersion = product.Version() }, admin.AccessToken);

    private static Task<Reply> AddVariant(
        AuthHarness app, Account admin, int productId, string sku, decimal price = 10, int stock = 0, int[]? values = null) =>
        app.SendAsync(HttpMethod.Post, $"admin/products/{productId}/variants",
            new { sku, price, optionValueIds = values ?? [], initialStock = stock }, admin.AccessToken);

    private static int[] ValueIds(JsonElement product, int option) =>
        product.GetProperty("options")[option].GetProperty("values").EnumerateArray().Select(v => v.Id()).ToArray();

    private static string NewSku() => $"SKU-{Guid.NewGuid():N}"[..20];

    private static string? FieldCode(Reply reply, string field) =>
        reply.Json.GetProperty("errors").TryGetProperty(field, out var found) ? found[0].GetProperty("code").GetString() : reply.Body;

    [Fact]
    public async Task Opening_stock_creates_the_inventory_row_and_one_initial_movement()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        var other = await app.NewProductAsync(admin);

        var stocked = Expect(HttpStatusCode.Created, await AddVariant(app, admin, product.Id(), NewSku(), 19.90m, 7));
        var empty = Expect(HttpStatusCode.Created, await AddVariant(app, admin, other.Id(), NewSku(), 5));

        Assert.Equal(7, stocked.GetProperty("stock").GetInt32());
        await using var db = app.Db();
        var movement = await db.StockMovements.SingleAsync(m => m.VariantId == stocked.Id(), Token);
        Assert.Equal((StockMovementType.Initial, 7, 7), (movement.Type, movement.QuantityChange, movement.QuantityAfter));
        Assert.NotNull(movement.ActorUserId);
        Assert.Equal(7, (await db.InventoryItems.SingleAsync(i => i.VariantId == stocked.Id(), Token)).Quantity);
        Assert.Equal(0, (await db.InventoryItems.SingleAsync(i => i.VariantId == empty.Id(), Token)).Quantity);
        Assert.False(await db.StockMovements.AnyAsync(m => m.VariantId == empty.Id(), Token));
        Assert.True(await db.AuditLogEntries.AnyAsync(
            a => a.Action == "variant.created" && a.TargetId == stocked.Id().ToString(), Token));
    }

    [Fact]
    public async Task A_sku_is_unique_across_products_in_any_letter_case()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var first = await app.NewProductAsync(admin);
        var second = await app.NewProductAsync(admin);
        var third = await app.NewProductAsync(admin);
        var sku = NewSku();

        Expect(HttpStatusCode.Created, await AddVariant(app, admin, first.Id(), sku));
        var again = await AddVariant(app, admin, second.Id(), sku.ToLowerInvariant());

        Assert.Equal(HttpStatusCode.Conflict, again.Status);
        Assert.Equal("duplicate_sku", again.Code);

        // Two requests at the same moment: exactly one wins, and neither is a server error.
        var contested = NewSku();
        var both = await Task.WhenAll(
            AddVariant(app, admin, second.Id(), contested), AddVariant(app, admin, third.Id(), contested));
        Assert.Equal(
            [HttpStatusCode.Created, HttpStatusCode.Conflict], both.Select(r => r.Status).Order());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(10.005)]
    [InlineData(10000000)]
    public async Task A_price_is_above_zero_with_two_decimals(double price)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);

        var reply = await AddVariant(app, admin, product.Id(), NewSku(), (decimal)price);

        Assert.Equal("out_of_range", FieldCode(reply, "price"));
    }

    [Fact]
    public async Task Opening_stock_cannot_be_negative()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);

        var reply = await AddVariant(app, admin, product.Id(), NewSku(), 1, -1);

        Assert.Equal("out_of_range", FieldCode(reply, "initialStock"));
    }

    [Fact]
    public async Task At_most_two_options_and_each_combination_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);

        var three = await SetOptions(app, admin, product, Option("A", "1"), Option("B", "1"), Option("C", "1"));
        var sameValue = await SetOptions(app, admin, product, Option("Size", "S", "s"));
        product = Expect(HttpStatusCode.OK,
            await SetOptions(app, admin, product, Option("Colour", "Blue", "White"), Option("Size", "S", "L")));
        var colours = ValueIds(product, 0);
        var sizes = ValueIds(product, 1);

        Expect(HttpStatusCode.Created,
            await AddVariant(app, admin, product.Id(), NewSku(), values: [colours[0], sizes[0]]));
        var repeated = await AddVariant(app, admin, product.Id(), NewSku(), values: [sizes[0], colours[0]]);
        var incomplete = await AddVariant(app, admin, product.Id(), NewSku(), values: [colours[1]]);
        var twoColours = await AddVariant(app, admin, product.Id(), NewSku(), values: [colours[0], colours[1]]);

        Assert.Equal("out_of_range", FieldCode(three, "options"));
        Assert.Equal("already_used", FieldCode(sameValue, "options[0].values[1].name.en"));
        Assert.Equal("already_used", FieldCode(repeated, "optionValueIds"));
        Assert.Equal("not_allowed", FieldCode(incomplete, "optionValueIds"));
        Assert.Equal("not_allowed", FieldCode(twoColours, "optionValueIds"));
    }

    [Fact]
    public async Task Options_are_frozen_once_a_variant_exists()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        product = Expect(HttpStatusCode.OK, await SetOptions(app, admin, product, Option("Size", "S", "M")));
        var sizes = ValueIds(product, 0);
        var optionId = product.GetProperty("options")[0].Id();
        Expect(HttpStatusCode.Created, await AddVariant(app, admin, product.Id(), NewSku(), values: [sizes[0]]));
        product = await app.GetProductAsync(admin, product.Id());

        object Size(params (int? Id, string Name)[] values) => new
        {
            id = optionId,
            name = Text("Size"),
            values = values.Select(v => new { id = v.Id, name = Text(v.Name) }).ToArray(),
        };

        var secondOption = await SetOptions(app, admin, product, Size((sizes[0], "S"), (sizes[1], "M")), Option("Colour", "Red"));
        var removed = await SetOptions(app, admin, product);
        var usedValue = await SetOptions(app, admin, product, Size((sizes[1], "M")));
        var allowed = await SetOptions(app, admin, product, Size((sizes[0], "Small"), (null, "L")));

        Assert.Equal("in_use", secondOption.Code);
        Assert.Equal("in_use", removed.Code);
        Assert.Equal("in_use", usedValue.Code);
        // Renaming the used value, adding one and removing the unused one are fine.
        var changed = Expect(HttpStatusCode.OK, allowed);
        var names = changed.GetProperty("options")[0].GetProperty("values").EnumerateArray()
            .Select(v => v.GetProperty("name").GetProperty("en").GetString());
        Assert.Equal(["Small", "L"], names);
        Assert.Equal(sizes[0], changed.GetProperty("variants")[0].GetProperty("optionValueIds")[0].GetInt32());
    }

    [Fact]
    public async Task A_published_product_keeps_an_active_variant_and_a_change_needs_the_version()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        await app.AddImageAndVariantAsync(product.Id(), 10);
        Expect(HttpStatusCode.OK, await app.SetStatusAsync(admin, product.Id(), "Published", product.Version()));
        var variant = (await app.GetProductAsync(admin, product.Id())).GetProperty("variants")[0];
        var path = $"admin/products/{product.Id()}/variants/{variant.Id()}";
        object Change(decimal price, bool isActive, string version) =>
            new { sku = variant.GetProperty("sku").GetString(), price, isActive, rowVersion = version };

        var off = await app.SendAsync(HttpMethod.Put, path, Change(12, false, variant.Version()), admin.AccessToken);
        var priced = Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Put, path, Change(12.5m, true, variant.Version()), admin.AccessToken));
        var stale = await app.SendAsync(HttpMethod.Put, path, Change(13, true, variant.Version()), admin.AccessToken);
        var elsewhere = await app.SendAsync(HttpMethod.Put,
            $"admin/products/{(await app.NewProductAsync(admin)).Id()}/variants/{variant.Id()}",
            Change(1, true, priced.Version()), admin.AccessToken);

        Assert.Equal("publish_requirements_not_met", off.Code);
        Assert.Equal(12.5m, priced.GetProperty("price").GetDecimal());
        Assert.Equal("concurrency_conflict", stale.Code);
        Assert.Equal(HttpStatusCode.NotFound, elsewhere.Status);
    }

    [Fact]
    public async Task Changing_one_variant_leaves_its_sibling_alone()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = Expect(HttpStatusCode.OK,
            await SetOptions(app, admin, await app.NewProductAsync(admin), Option("Size", "S", "M")));
        var sizes = ValueIds(product, 0);
        var first = Expect(HttpStatusCode.Created,
            await AddVariant(app, admin, product.Id(), NewSku(), 10, 3, [sizes[0]]));
        var second = Expect(HttpStatusCode.Created,
            await AddVariant(app, admin, product.Id(), NewSku(), 20, 4, [sizes[1]]));

        Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"admin/products/{product.Id()}/variants/{first.Id()}",
            new { sku = first.GetProperty("sku").GetString(), price = 15m, isActive = true, rowVersion = first.Version() },
            admin.AccessToken));

        var sibling = (await app.GetProductAsync(admin, product.Id())).GetProperty("variants")
            .EnumerateArray().Single(v => v.Id() == second.Id());
        Assert.Equal((20m, 4, second.Version()),
            (sibling.GetProperty("price").GetDecimal(), sibling.GetProperty("stock").GetInt32(), sibling.Version()));
    }
}
