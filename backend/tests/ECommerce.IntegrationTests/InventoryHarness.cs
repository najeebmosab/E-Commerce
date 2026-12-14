using System.Net;
using System.Text.Json;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Variants with real opening stock, made through the API as an administrator makes them.</summary>
internal static class InventoryHarness
{
    /// <summary>A part of a SKU that no other test's variants share.</summary>
    public static string Tag() => "INV-" + Guid.NewGuid().ToString("N")[..10];

    public static async Task<JsonElement> NewStockedAsync(
        this AuthHarness app, Account admin, int stock, string? sku = null, string? name = null)
    {
        var product = await app.NewProductAsync(admin, name);
        return Expect(HttpStatusCode.Created, await app.SendAsync(HttpMethod.Post, $"admin/products/{product.Id()}/variants",
            new { sku = sku ?? Tag(), price = 10, optionValueIds = Array.Empty<int>(), initialStock = stock },
            admin.AccessToken));
    }

    public static Task<Reply> AdjustAsync(
        this AuthHarness app, Account admin, int variantId, int change, string? note = "Counted again", Guid? key = null) =>
        app.SendAsync(HttpMethod.Post, $"admin/inventory/{variantId}/adjustments",
            new { quantityChange = change, note, clientRequestId = key ?? Guid.NewGuid() }, admin.AccessToken);

    public static async Task<JsonElement> InventoryAsync(
        this AuthHarness app, Account admin, string query, string? language = null) =>
        Expect(HttpStatusCode.OK, await app.SendAsync(
            HttpMethod.Get, "admin/inventory?" + query, bearer: admin.AccessToken, language: language));

    public static async Task<JsonElement> HistoryAsync(
        this AuthHarness app, Account admin, int variantId, string query = "pageSize=100") =>
        Expect(HttpStatusCode.OK, await app.SendAsync(
            HttpMethod.Get, $"admin/inventory/{variantId}/movements?{query}", bearer: admin.AccessToken));

    public static List<JsonElement> Items(this JsonElement page) => page.GetProperty("items").EnumerateArray().ToList();

    public static int Number(this JsonElement json, string property) => json.GetProperty(property).GetInt32();
}
