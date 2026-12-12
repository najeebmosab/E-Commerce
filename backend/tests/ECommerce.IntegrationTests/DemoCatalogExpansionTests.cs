using System.Text.Json;
using ECommerce.Application.Abstractions;
using ECommerce.Domain.Catalog;
using ECommerce.Domain.Common;
using ECommerce.Infrastructure.Catalog;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.IntegrationTests;

public sealed class DemoCatalogExpansionTests : IAsyncLifetime
{
    private readonly TestDatabase _database = new();
    private readonly string _folder = Directory.CreateTempSubdirectory("demo-expansion-").FullName;

    public async ValueTask InitializeAsync() => await _database.InitializeAsync();

    public async ValueTask DisposeAsync()
    {
        await _database.DisposeAsync();
        Directory.Delete(_folder, recursive: true);
    }

    [Fact]
    public async Task It_adds_beside_what_is_there_once_and_finishes_what_was_interrupted()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var app = new AuthHarness(_database);
        using var seeding = app.Api.WithWebHostBuilder(
            builder => builder.ConfigureTestServices(s => s.AddScoped<ICurrentUser, SeedActor>()));
        var root = DemoFiles.RepositoryRoot();
        async Task<(bool Succeeded, string Message)> Expand(bool dryRun = false)
        {
            using var scope = seeding.Services.CreateScope();
            return await scope.ServiceProvider.GetRequiredService<DemoCatalogExpander>()
                .ExpandAsync(_folder, dryRun, _ => { }, cancellationToken);
        }

        using (var scope = seeding.Services.CreateScope())
        {
            var seeded = await scope.ServiceProvider.GetRequiredService<DemoCatalogSeeder>().SeedAsync(
                Path.Combine(root, "docs", "design", "final", "assets", "img"), cancellationToken);
            Assert.True(seeded.Succeeded, seeded.Message);
        }

        File.Copy(Path.Combine(root, "docs", "design", "final", "assets", "img", "mug.png"),
            Path.Combine(_folder, "one.png"));
        WriteManifest();
        async Task<(int Categories, int Brands, int Products, int Variants, int Images)> Count()
        {
            await using var db = _database.CreateContext();
            return (await db.Categories.CountAsync(cancellationToken), await db.Brands.CountAsync(cancellationToken),
                await db.Products.CountAsync(cancellationToken),
                await db.ProductVariants.CountAsync(cancellationToken),
                await db.ProductImages.CountAsync(cancellationToken));
        }

        var before = await Count();
        var dry = await Expand(dryRun: true);
        Assert.True(dry.Succeeded, dry.Message);
        Assert.Contains("Categories to add: 2. Brands to add: 1. Products to add: 2", dry.Message);
        Assert.Equal(before, await Count());
        Assert.Empty(Directory.GetFiles(_folder, "checkpoint-*"));

        var first = await Expand();
        Assert.True(first.Succeeded, first.Message);
        var after = await Count();
        Assert.Equal(
            (before.Categories + 2, before.Brands + 1, before.Products + 2, before.Variants + 3, before.Images + 2),
            after);

        var second = await Expand();
        Assert.Contains("Products to add: 0, to finish: 0, left alone: 2", second.Message);
        Assert.Equal(after, await Count());

        // As if the run had stopped before publishing: unfinished in the checkpoint, still a draft.
        var checkpoint = Directory.GetFiles(_folder, "checkpoint-*").Single();
        File.WriteAllText(checkpoint, (await File.ReadAllTextAsync(checkpoint, cancellationToken))
            .Replace("\"Test stool\": true", "\"Test stool\": false"));
        await using (var db = _database.CreateContext())
        {
            await db.Database.ExecuteSqlAsync(
                $"UPDATE Products SET Status = 'Draft' WHERE Id IN (SELECT ProductId FROM ProductTranslations WHERE Name = 'Test stool')",
                cancellationToken);
        }

        var resumed = await Expand();
        Assert.True(resumed.Succeeded, resumed.Message);
        Assert.Contains("to finish: 1", resumed.Message);
        Assert.Equal(after, await Count());
        await using var check = _database.CreateContext();
        Assert.Equal(ProductStatus.Published, await check.Products
            .Where(p => p.Translations.Any(t => t.Name == "Test stool"))
            .Select(p => p.Status).SingleAsync(cancellationToken));
        Assert.True(await check.AuditLogEntries.AllAsync(
            e => e.ActorType == ActorType.System && e.ActorUserId == null, cancellationToken));
    }

    private void WriteManifest()
    {
        static object Text(string en) => new { en, ar = en + " ar", he = en + " he" };
        object Product(string name, string category, string status, object[] options, object[] variants) => new
        {
            name = Text(name),
            description = Text(name + " described"),
            category,
            brand = "Test Brand",
            status,
            options,
            variants,
            pictures = new[] { new { file = "one.png", alt = Text(name + " picture") } },
        };
        File.WriteAllText(Path.Combine(_folder, "manifest.json"), JsonSerializer.Serialize(new
        {
            // "Furniture" is already there and is reused.
            categories = new object[]
            {
                new { key = "furniture", parent = (string?)null, name = Text("Furniture") },
                new { key = "stools", parent = "furniture", name = Text("Test stools") },
                new { key = "extra", parent = (string?)null, name = Text("Test extra") },
            },
            brands = new[] { "Test Brand" },
            products = new[]
            {
                Product("Test stool", "stools", "Published",
                    [new { name = Text("Colour"), values = new[] { new { key = "a", name = Text("Red") }, new { key = "b", name = Text("Blue") } } }],
                    [new { sku = "TST-A", price = 10, stock = 1, values = new[] { "a" } }, new { sku = "TST-B", price = 12, stock = 0, values = new[] { "b" } }]),
                Product("Test box", "extra", "Draft", [],
                    [new { sku = "TST-C", price = 5, stock = 3, values = Array.Empty<string>() }]),
            },
        }));
    }
}
