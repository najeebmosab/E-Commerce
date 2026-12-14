using System.Net;
using System.Text.Json;
using ECommerce.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

internal sealed record Sellable(int ProductId, int VariantId, string Name);

/// <summary>Published products with real stock, and the cart requests a customer makes.</summary>
internal static class CartHarness
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public static async Task<Sellable> NewOnSaleAsync(
        this AuthHarness app, Account admin, int stock, decimal price = 10m, bool publish = true)
    {
        var name = Unique("Lamp");
        var product = await app.NewProductAsync(admin, name);
        var variant = Expect(HttpStatusCode.Created, await app.SendAsync(
            HttpMethod.Post, $"admin/products/{product.Id()}/variants",
            new { sku = InventoryHarness.Tag(), price, optionValueIds = Array.Empty<int>(), initialStock = stock },
            admin.AccessToken));
        await using (var db = app.Db())
        {
            db.ProductImages.Add(new ProductImage
            {
                ProductId = product.Id(), StorageKey = $"{Guid.NewGuid():N}.webp", ContentType = "image/webp",
                SizeBytes = 1, Width = 1, Height = 1, IsPrimary = true,
            });
            await db.SaveChangesAsync(Token);
        }

        if (publish)
        {
            var current = await app.GetProductAsync(admin, product.Id());
            Expect(HttpStatusCode.OK, await app.SetStatusAsync(admin, product.Id(), "Published", current.Version()));
        }

        return new Sellable(product.Id(), variant.Id(), name);
    }

    public static async Task SetPriceAsync(this AuthHarness app, int variantId, decimal price)
    {
        await using var db = app.Db();
        await db.ProductVariants.Where(v => v.Id == variantId)
            .ExecuteUpdateAsync(set => set.SetProperty(v => v.Price, price), Token);
    }

    public static async Task SetStockAsync(this AuthHarness app, int variantId, int stock)
    {
        await using var db = app.Db();
        await db.InventoryItems.Where(i => i.VariantId == variantId)
            .ExecuteUpdateAsync(set => set.SetProperty(i => i.Quantity, stock), Token);
    }

    public static async Task DeactivateAsync(this AuthHarness app, int variantId)
    {
        await using var db = app.Db();
        await db.ProductVariants.Where(v => v.Id == variantId)
            .ExecuteUpdateAsync(set => set.SetProperty(v => v.IsActive, false), Token);
    }

    public static object Line(int variantId, int quantity) => new { variantId, quantity };

    public static Task<Reply> AddAsync(this AuthHarness app, Account customer, int variantId, int quantity = 1) =>
        app.SendAsync(HttpMethod.Post, "cart/items", Line(variantId, quantity), customer.AccessToken);

    public static async Task<JsonElement> CartAsync(this AuthHarness app, Account customer, string? language = null) =>
        Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Get, "cart", bearer: customer.AccessToken, language: language));

    public static Task<Reply> MergeAsync(this AuthHarness app, Account customer, Guid key, params object[] items) =>
        app.SendAsync(HttpMethod.Post, "cart/merge", new { mergeKey = key, items }, customer.AccessToken);

    public static List<JsonElement> Lines(this JsonElement cart) => cart.GetProperty("lines").EnumerateArray().ToList();

    /// <summary>Variant and quantity of each line, in the cart's order.</summary>
    public static (int, int)[] Held(this JsonElement cart) =>
        cart.Lines().Select(l => (l.GetProperty("variantId").GetInt32(), l.GetProperty("quantity").GetInt32())).ToArray();

    public static decimal Money(this JsonElement json, string property) => json.GetProperty(property).GetDecimal();

    public static string Text(this JsonElement json, string property) => json.GetProperty(property).GetString()!;
}
