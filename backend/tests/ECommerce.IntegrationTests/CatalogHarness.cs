using System.Net;
using System.Text.Json;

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
