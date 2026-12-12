using System.Text.Json;
using System.Text.Json.Serialization;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>
/// Adds the larger demo catalog described by <c>manifest.json</c> (built by tools/demo-catalog) to whatever
/// catalog is already there, through the same services and upload checks as the administration screens.
///
/// It only adds. Categories and brands with the same English name are reused as they are. A product whose English
/// name already exists is left alone unless this command started it and was interrupted, which a checkpoint file
/// beside the manifest records; then only its missing parts are added.
/// </summary>
public sealed class DemoCatalogExpander(
    AppDbContext db, ICategoryService categories, IBrandService brands,
    IProductService products, IVariantService variants, IImageService images)
{
    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        Converters = { new JsonStringEnumConverter() },
        WriteIndented = true,
    };

    public async Task<(bool Succeeded, string Message)> ExpandAsync(
        string folder, bool dryRun, Action<string> log, CancellationToken cancellationToken)
    {
        var file = Path.Combine(folder, "manifest.json");
        if (!File.Exists(file))
        {
            return (false, $"No manifest.json in {Path.GetFullPath(folder)}. Run: node tools/demo-catalog/build.mjs");
        }

        var manifest = JsonSerializer.Deserialize<Manifest>(await File.ReadAllTextAsync(file, cancellationToken), Json)!;
        var problems = Check(manifest, folder);
        if (problems.Count > 0)
        {
            return (false, "The manifest is refused:\n" + string.Join('\n', problems.Take(20)));
        }

        // One checkpoint per database: a rehearsal elsewhere must not be read as progress here.
        var checkpointFile = Path.Combine(folder, $"checkpoint-{db.Database.GetDbConnection().Database}.json");
        var checkpoint = File.Exists(checkpointFile)
            ? JsonSerializer.Deserialize<Dictionary<string, bool>>(
                await File.ReadAllTextAsync(checkpointFile, cancellationToken), Json)!
            : [];
        async Task Record(string name, bool done)
        {
            checkpoint[name] = done;
            await File.WriteAllTextAsync(
                checkpointFile + ".part", JsonSerializer.Serialize(checkpoint, Json), cancellationToken);
            File.Move(checkpointFile + ".part", checkpointFile, overwrite: true);
        }

        var existing = await db.Products.AsNoTracking()
            .SelectMany(p => p.Translations.Where(t => t.LanguageCode == "en").Select(t => new { t.Name, p.Id }))
            .ToListAsync(cancellationToken);
        var productIds = existing.GroupBy(p => p.Name, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First().Id, StringComparer.OrdinalIgnoreCase);
        bool Ours(string name) => checkpoint.TryGetValue(name, out var done) && !done;
        var toCreate = manifest.Products.Where(p => !productIds.ContainsKey(p.Name.En!)).ToList();
        var toFinish = manifest.Products.Where(p => productIds.ContainsKey(p.Name.En!) && Ours(p.Name.En!)).ToList();
        var work = toCreate.Concat(toFinish).ToList();

        // A code that another product already uses would stop the run half-way.
        var planned = toCreate.SelectMany(p => p.Variants).Select(v => v.Sku).ToList();
        var taken = await db.ProductVariants.AsNoTracking().Where(v => planned.Contains(v.Sku))
            .Select(v => v.Sku).ToListAsync(cancellationToken);
        if (taken.Count > 0)
        {
            return (false, "These codes are already used by other products: " + string.Join(", ", taken.Take(10)));
        }

        var categoryRows = await db.Categories.AsNoTracking()
            .Select(c => new CategoryRow(c.Id, c.ParentId,
                c.Translations.Where(t => t.LanguageCode == "en").Select(t => t.Name).First()))
            .ToListAsync(cancellationToken);
        var brandRows = await db.Brands.AsNoTracking().Select(b => new { b.Id, b.Name })
            .ToListAsync(cancellationToken);
        var newBrands = manifest.Brands
            .Where(name => !brandRows.Any(b => string.Equals(b.Name, name, StringComparison.OrdinalIgnoreCase)))
            .ToList();

        // Parents come before their children in the manifest.
        var categoryIds = new Dictionary<string, int>();
        var newCategories = new List<ManifestCategory>();
        foreach (var category in manifest.Categories)
        {
            var parentIsNew = category.Parent is not null && !categoryIds.ContainsKey(category.Parent);
            var parentId = category.Parent is null || parentIsNew ? (int?)null : categoryIds[category.Parent];
            var found = parentIsNew ? null : categoryRows.FirstOrDefault(c =>
                c.ParentId == parentId && string.Equals(c.Name, category.Name.En, StringComparison.OrdinalIgnoreCase));
            if (found is null)
            {
                newCategories.Add(category);
            }
            else
            {
                categoryIds[category.Key] = found.Id;
            }
        }

        var plan = $"Categories to add: {newCategories.Count}. Brands to add: {newBrands.Count}. "
            + $"Products to add: {toCreate.Count}, to finish: {toFinish.Count}, left alone: "
            + $"{manifest.Products.Count - work.Count}. "
            + $"Variants: {work.Sum(p => p.Variants.Count)}, pictures: {work.Sum(p => p.Pictures.Count)} at most.";
        if (dryRun)
        {
            return (true, "Dry run, nothing was written. " + plan);
        }

        log(plan);
        foreach (var category in newCategories)
        {
            categoryIds[category.Key] = Value(await categories.CreateAsync(
                new CategoryInput
                {
                    Name = category.Name,
                    ParentId = category.Parent is null ? null : categoryIds[category.Parent],
                },
                cancellationToken)).Id;
        }

        var brandIds = brandRows.ToDictionary(b => b.Name, b => b.Id, StringComparer.OrdinalIgnoreCase);
        foreach (var name in newBrands)
        {
            brandIds[name] = Value(await brands.CreateAsync(new BrandInput { Name = name }, cancellationToken)).Id;
        }

        var finished = 0;
        foreach (var demo in work)
        {
            db.ChangeTracker.Clear();
            AdminProduct product;
            if (productIds.TryGetValue(demo.Name.En!, out var id))
            {
                product = Value(await products.GetAsync(id, cancellationToken));
            }
            else
            {
                // Recorded first: if the run stops right after the insert, the product is still known as ours.
                await Record(demo.Name.En!, done: false);
                product = Value(await products.CreateAsync(
                    new ProductInput
                    {
                        Name = demo.Name,
                        Description = demo.Description,
                        CategoryId = categoryIds[demo.Category],
                        BrandId = brandIds[demo.Brand],
                    },
                    cancellationToken));
            }

            await CompleteAsync(product, demo, folder, cancellationToken);
            await Record(demo.Name.En!, done: true);
            if (++finished % 10 == 0 || finished == work.Count)
            {
                log($"{finished}/{work.Count} products, "
                    + $"{Environment.WorkingSet / 1024 / 1024} MB in use");
            }
        }

        return (true, "The demo catalog was expanded. " + plan);
    }

    private async Task CompleteAsync(
        AdminProduct product, ManifestProduct demo, string folder, CancellationToken cancellationToken)
    {
        if (demo.Options.Count > 0 && product.Options.Count == 0)
        {
            product = Value(await variants.SetOptionsAsync(
                product.Id,
                new OptionsInput
                {
                    RowVersion = product.RowVersion,
                    Options = demo.Options.Select(option => new OptionInput
                    {
                        Name = option.Name,
                        Values = option.Values
                            .Select(v => new OptionValueInput { Name = v.Name, SwatchHex = v.SwatchHex })
                            .ToList(),
                    }).ToList(),
                },
                cancellationToken));
        }

        // Options and values come back in the order they were given.
        var valueIds = demo.Options.Zip(product.Options)
            .SelectMany(pair => pair.First.Values.Zip(pair.Second.Values!))
            .ToDictionary(pair => pair.First.Key, pair => (int)pair.Second.Id!);

        var skus = product.Variants.Select(v => v.Sku).ToHashSet(StringComparer.OrdinalIgnoreCase);
        foreach (var variant in demo.Variants.Where(v => !skus.Contains(v.Sku)))
        {
            Value(await variants.CreateAsync(
                product.Id,
                new VariantCreate
                {
                    Sku = variant.Sku,
                    Price = variant.Price,
                    InitialStock = variant.Stock,
                    OptionValueIds = variant.Values.Select(key => valueIds[key]).ToList(),
                },
                cancellationToken));
        }

        var pictures = product.Images.Select(i => i.Alt.En).ToHashSet();
        foreach (var picture in demo.Pictures.Where(p => !pictures.Contains(p.Alt.En)))
        {
            var content = await File.ReadAllBytesAsync(Path.Combine(folder, picture.File), cancellationToken);
            Value(await images.UploadAsync(
                product.Id,
                new NewImage(
                    new UploadedFile(picture.File, "image/png", content),
                    picture.Alt,
                    picture.Value is null ? null : valueIds[picture.Value]),
                cancellationToken));
        }

        ProductStatus[] steps = demo.Status switch
        {
            ProductStatus.Published => [ProductStatus.Published],
            ProductStatus.Archived => [ProductStatus.Published, ProductStatus.Archived],
            _ => [],
        };
        var current = Value(await products.GetAsync(product.Id, cancellationToken));
        foreach (var status in steps.Skip(Array.IndexOf(steps, current.Status) + 1))
        {
            current = Value(await products.SetStatusAsync(
                product.Id,
                new ProductStatusRequest { Status = status, RowVersion = current.RowVersion },
                cancellationToken));
        }
    }

    /// <summary>What can be known before writing anything; the services check the rest again.</summary>
    private static List<string> Check(Manifest manifest, string folder)
    {
        var problems = new List<string>();
        var categoryKeys = new HashSet<string>();
        foreach (var category in manifest.Categories)
        {
            if (category.Parent is not null && !categoryKeys.Contains(category.Parent))
            {
                problems.Add($"Category {category.Key}: its parent does not come before it.");
            }

            categoryKeys.Add(category.Key);
            Translated($"Category {category.Key}", category.Name, 100);
        }

        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var skus = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var product in manifest.Products)
        {
            var at = product.Name.En ?? "(a product without an English name)";
            Translated(at, product.Name, 150);
            Translated(at, product.Description, 4000);
            if (!names.Add(at)) problems.Add($"{at}: the name is used twice.");
            if (!categoryKeys.Contains(product.Category)) problems.Add($"{at}: unknown category.");
            if (!manifest.Brands.Contains(product.Brand)) problems.Add($"{at}: unknown brand.");
            if (product.Options.Count > 2) problems.Add($"{at}: more than two options.");
            if (product.Variants.Count == 0) problems.Add($"{at}: no variant.");
            if (product.Pictures.Count is 0 or > 8) problems.Add($"{at}: needs one to eight pictures.");

            var values = product.Options.SelectMany(o => o.Values).Select(v => v.Key).ToHashSet();
            var combinations = new HashSet<string>();
            foreach (var variant in product.Variants)
            {
                if (!skus.Add(variant.Sku)) problems.Add($"{at}: the code {variant.Sku} is used twice.");
                if (variant.Price <= 0 || variant.Stock < 0) problems.Add($"{at}: bad price or stock.");
                if (variant.Values.Count != product.Options.Count || !variant.Values.All(values.Contains)
                    || !combinations.Add(string.Join('|', variant.Values.Order())))
                {
                    problems.Add($"{at}: {variant.Sku} is not one value of each option, or repeats one.");
                }
            }

            foreach (var picture in product.Pictures)
            {
                Translated(at, picture.Alt, 200);
                if (picture.Value is not null && !values.Contains(picture.Value)) problems.Add($"{at}: unknown value.");
                if (Path.GetFileName(picture.File) != picture.File || !File.Exists(Path.Combine(folder, picture.File)))
                {
                    problems.Add($"{at}: the picture {picture.File} is missing.");
                }
            }
        }

        return problems;

        void Translated(string at, LocalizedText text, int max)
        {
            foreach (var value in new[] { text.En, text.Ar, text.He })
            {
                if (string.IsNullOrWhiteSpace(value) || value.Length > max)
                {
                    problems.Add($"{at}: a text is missing in one language, or too long.");
                }
            }
        }
    }

    private static T Value<T>(Result<T> result) => result.Failure is null
        ? result.Value!
        : throw new InvalidOperationException($"The demo catalog was refused: {result.Failure.Error} "
            + string.Join(", ", result.Failure.Fields?.Select(f => $"{f.Field}={f.Code}") ?? []));

    private sealed record CategoryRow(int Id, int? ParentId, string Name);

    private sealed record Manifest(
        List<ManifestCategory> Categories, List<string> Brands, List<ManifestProduct> Products);

    private sealed record ManifestCategory(string Key, string? Parent, LocalizedText Name);

    private sealed record ManifestProduct(
        LocalizedText Name, LocalizedText Description, string Category, string Brand, ProductStatus Status,
        List<ManifestOption> Options, List<ManifestVariant> Variants, List<ManifestPicture> Pictures);

    private sealed record ManifestOption(LocalizedText Name, List<ManifestValue> Values);

    private sealed record ManifestValue(string Key, LocalizedText Name, string? SwatchHex);

    private sealed record ManifestVariant(string Sku, decimal Price, int Stock, List<string> Values);

    private sealed record ManifestPicture(string File, string? Value, LocalizedText Alt);
}
