using System.Net;
using System.Text.Json;
using ECommerce.Domain.Catalog;

namespace ECommerce.IntegrationTests;

/// <summary>Catalog requests made as an administrator. Names are unique, because tests share one database.</summary>
internal static class CatalogHarness
{
    public static string Unique(string name) => $"{name} {Guid.NewGuid():N}"[..(name.Length + 9)];

    public static object Text(string en, string? ar = null, string? he = null) => new { en, ar, he };

    public static Task<Reply> PostCategoryAsync(this AuthHarness app, Account admin, string name, int? parentId = null) =>
        app.SendAsync(HttpMethod.Post, "admin/categories", new { name = Text(name), parentId }, admin.AccessToken);

    public static async Task<JsonElement> NewCategoryAsync(
        this AuthHarness app, Account admin, string? name = null, int? parentId = null) =>
        Expect(HttpStatusCode.Created, await app.PostCategoryAsync(admin, name ?? Unique("Category"), parentId));

    public static int Id(this JsonElement json) => json.GetProperty("id").GetInt32();

    public static string Version(this JsonElement json) => json.GetProperty("rowVersion").GetString()!;

    public static JsonElement Expect(HttpStatusCode status, Reply reply)
    {
        Assert.True(status == reply.Status, $"Expected {status}, got {reply.Status}: {reply.Body}");
        return reply.Body.Length == 0 ? default : reply.Json;
    }
}

/// <summary>Products for tests. Images and variants are written directly where their own rules are not under test.</summary>
internal static class ProductHarness
{
    public static async Task<JsonElement> NewProductAsync(
        this AuthHarness app, Account admin, string? name = null, int? categoryId = null, int? brandId = null)
    {
        categoryId ??= (await app.NewCategoryAsync(admin)).Id();
        return CatalogHarness.Expect(HttpStatusCode.Created, await app.SendAsync(HttpMethod.Post, "admin/products",
            new { name = CatalogHarness.Text(name ?? CatalogHarness.Unique("Product")), categoryId, brandId },
            admin.AccessToken));
    }

    public static async Task<JsonElement> GetProductAsync(this AuthHarness app, Account admin, int id) =>
        CatalogHarness.Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Get, $"admin/products/{id}", bearer: admin.AccessToken));

    public static Task<Reply> SetStatusAsync(this AuthHarness app, Account admin, int id, string status, string version) =>
        app.SendAsync(HttpMethod.Post, $"admin/products/{id}/status", new { status, rowVersion = version }, admin.AccessToken);

    /// <summary>What publishing needs besides a name and a category.</summary>
    public static async Task AddImageAndVariantAsync(this AuthHarness app, int productId, decimal price = 10m, bool active = true)
    {
        await using var db = app.Db();
        db.ProductImages.Add(new ProductImage
        {
            ProductId = productId, StorageKey = $"{Guid.NewGuid():N}.webp", ContentType = "image/webp",
            SizeBytes = 1, Width = 1, Height = 1, IsPrimary = !db.ProductImages.Any(i => i.ProductId == productId),
        });
        db.ProductVariants.Add(new ProductVariant
        {
            ProductId = productId, Sku = $"T-{Guid.NewGuid():N}", Price = price, IsActive = active,
        });
        await db.SaveChangesAsync(TestContext.Current.CancellationToken);
    }
}
