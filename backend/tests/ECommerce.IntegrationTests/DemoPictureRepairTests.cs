using System.Text.Json;
using ECommerce.Application.Abstractions;
using ECommerce.Infrastructure.Catalog;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.IntegrationTests;

public sealed class DemoPictureRepairTests : IAsyncLifetime
{
    private readonly TestDatabase _database = new();
    private readonly string _folder = Directory.CreateTempSubdirectory("demo-repair-").FullName;

    public async ValueTask InitializeAsync() => await _database.InitializeAsync();

    public async ValueTask DisposeAsync()
    {
        await _database.DisposeAsync();
        Directory.Delete(_folder, recursive: true);
    }

    [Fact]
    public async Task It_redraws_and_links_the_named_pictures_only_and_can_be_undone()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        await using var app = new AuthHarness(_database);
        using var seeding = app.Api.WithWebHostBuilder(
            builder => builder.ConfigureTestServices(s => s.AddScoped<ICurrentUser, SeedActor>()));
        var images = Path.Combine(DemoFiles.RepositoryRoot(), "docs", "design", "final", "assets", "img");
        using (var scope = seeding.Services.CreateScope())
        {
            var seeded = await scope.ServiceProvider.GetRequiredService<DemoCatalogSeeder>()
                .SeedAsync(images, cancellationToken);
            Assert.True(seeded.Succeeded, seeded.Message);
        }

        async Task<(bool Succeeded, string Message)> Run(
            Func<DemoPictureRepairer, Task<(bool Succeeded, string Message)>> action)
        {
            using var scope = seeding.Services.CreateScope();
            return await action(scope.ServiceProvider.GetRequiredService<DemoPictureRepairer>());
        }

        Task<(bool Succeeded, string Message)> Repair(bool dryRun = false) =>
            Run(r => r.RepairAsync(_folder, dryRun, cancellationToken));

        async Task<List<(int Id, string Key, int Size, int? Value)>> Rows()
        {
            await using var db = _database.CreateContext();
            return (await db.ProductImages.AsNoTracking().OrderBy(i => i.Id).ToListAsync(cancellationToken))
                .Select(i => (i.Id, i.StorageKey, i.SizeBytes, i.OptionValueId)).ToList();
        }

        // A picture of a product with a colour option that is not tied to a colour yet.
        await using var read = _database.CreateContext();
        var target = await read.ProductImages.AsNoTracking()
            .Where(i => i.OptionValueId == null && read.ProductOptionValues.Any(v => v.ProductId == i.ProductId))
            .Select(i => new
            {
                i.Id,
                Product = read.Products.Where(p => p.Id == i.ProductId)
                    .SelectMany(p => p.Translations).Where(t => t.LanguageCode == "en").Select(t => t.Name).First(),
                Value = read.ProductOptionValues.Where(v => v.ProductId == i.ProductId).OrderBy(v => v.Id)
                    .SelectMany(v => v.Translations).Where(t => t.LanguageCode == "en").Select(t => t.Name).First(),
            })
            .FirstAsync(cancellationToken);
        // The seeded pictures share one text; the generated ones each have their own, which is how one is named.
        const string alt = "The picture to correct";
        await read.Database.ExecuteSqlAsync(
            $"UPDATE ProductImageTranslations SET AltText = {alt} WHERE ImageId = {target.Id} AND LanguageCode = 'en'",
            cancellationToken);
        File.Copy(Path.Combine(images, "mug.png"), Path.Combine(_folder, "new.png"));
        void Write(string product) => File.WriteAllText(Path.Combine(_folder, "repair.json"), JsonSerializer.Serialize(
            new[] { new { product, alt, file = "new.png", value = target.Value } }));

        var before = await Rows();
        var files = Directory.GetFiles(app.Api.MediaFolder).Length;

        Write("A product that is not there");
        var unknown = await Repair();
        Assert.False(unknown.Succeeded, unknown.Message);
        Assert.Equal(before, await Rows());

        Write(target.Product);
        var dry = await Repair(dryRun: true);
        Assert.Contains("Pictures to redraw: 1. Colour links to set: 1.", dry.Message);
        Assert.Equal(before, await Rows());
        Assert.Equal(files, Directory.GetFiles(app.Api.MediaFolder).Length);

        var applied = await Repair();
        Assert.True(applied.Succeeded, applied.Message);
        var after = await Rows();
        var changed = Assert.Single(after.Except(before));
        var earlier = before.Single(r => r.Id == target.Id);
        Assert.Equal(target.Id, changed.Id);
        Assert.NotEqual(earlier.Key, changed.Key);
        Assert.NotNull(changed.Value);
        // The earlier file is still there.
        Assert.True(File.Exists(Path.Combine(app.Api.MediaFolder, earlier.Key)));
        Assert.Equal(files + 1, Directory.GetFiles(app.Api.MediaFolder).Length);

        var again = await Repair();
        Assert.Contains("Already done: 1.", again.Message);
        Assert.Equal(after, await Rows());

        var undone = await Run(r => r.RollbackAsync(_folder, cancellationToken));
        Assert.True(undone.Succeeded, undone.Message);
        Assert.Equal(before, await Rows());
        Assert.Equal(files, Directory.GetFiles(app.Api.MediaFolder).Length);
    }
}
