using ECommerce.Application.Abstractions;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Domain.Inventory;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>
/// Options and variants. Once a product has a variant its options are frozen (DEC-065): values may be
/// added, renamed and, while nothing uses them, removed. A variant never changes its combination.
/// </summary>
public sealed class VariantService(AppDbContext db, AuditTrail audit, ICurrentUser caller, TimeProvider time)
    : IVariantService
{
    private const int NameLength = 50;
    private const string Target = "ProductVariant";
    private const string UniqueSku = "UQ_ProductVariants_Sku";

    private DateTime Now => time.GetUtcNow().UtcDateTime;

    public Task<Result<AdminProduct>> SetOptionsAsync(int productId, OptionsInput input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminProduct>(async () =>
        {
            if (await db.LockProductAsync(productId, cancellationToken) is not { } product)
            {
                return AppError.NotFound;
            }

            var problems = new List<FieldProblem>();
            var wanted = Read(input, problems);
            CatalogSupport.ExpectVersion(db, product, input.RowVersion, problems);
            var options = await db.ProductOptions.Include(o => o.Translations)
                .Where(o => o.ProductId == productId).OrderBy(o => o.Position).ToListAsync(cancellationToken);
            var values = await db.ProductOptionValues.Include(v => v.Translations)
                .Where(v => v.ProductId == productId).ToListAsync(cancellationToken);

            // Identifiers must be this product's own, and a value stays with its option.
            for (var i = 0; i < wanted.Count; i++)
            {
                var option = wanted[i];
                if (option.Id is { } optionId && options.All(o => o.Id != optionId))
                {
                    problems.Add(new FieldProblem($"options[{i}].id", "not_allowed"));
                }

                for (var j = 0; j < option.Values.Count; j++)
                {
                    if (option.Values[j].Id is { } valueId
                        && !values.Any(v => v.Id == valueId && v.OptionId == option.Id))
                    {
                        problems.Add(new FieldProblem($"options[{i}].values[{j}].id", "not_allowed"));
                    }
                }
            }

            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            var combinations = await db.ProductVariants.Where(v => v.ProductId == productId)
                .Select(v => new { v.Option1ValueId, v.Option2ValueId }).ToListAsync(cancellationToken);
            if (combinations.Count > 0
                && !options.Select(o => (int?)o.Id).SequenceEqual(wanted.Select(o => o.Id)))
            {
                return AppError.InUse;
            }

            var kept = wanted.SelectMany(o => o.Values).Select(v => v.Id).OfType<int>().ToHashSet();
            var removed = values.Where(v => !kept.Contains(v.Id)).ToList();
            var removedIds = removed.Select(v => v.Id).ToList();
            if (removed.Count > 0
                && (combinations.Any(c => removedIds.Contains(c.Option1ValueId ?? 0) || removedIds.Contains(c.Option2ValueId ?? 0))
                    || await db.ProductImages.AnyAsync(
                        i => i.ProductId == productId && removedIds.Contains(i.OptionValueId ?? 0), cancellationToken)))
            {
                return AppError.InUse;
            }

            db.ProductOptionValues.RemoveRange(removed);
            var goneOptions = options.Where(o => wanted.All(w => w.Id != o.Id)).ToList();
            db.ProductOptions.RemoveRange(goneOptions);
            // Removed first, so that a position is free before another option takes it.
            await db.SaveChangesAsync(cancellationToken);

            var usedPositions = options.Except(goneOptions).Select(o => o.Position).ToHashSet();
            foreach (var choice in wanted)
            {
                var option = options.SingleOrDefault(o => o.Id == choice.Id);
                if (option is null)
                {
                    var position = (byte)(usedPositions.Contains(1) ? 2 : 1);
                    usedPositions.Add(position);
                    option = new ProductOption { ProductId = productId, Position = position };
                    db.ProductOptions.Add(option);
                }

                SetNames(option.Translations, choice.Names,
                    t => t.LanguageCode, (t, name) => t.Name = name,
                    (language, name) => new ProductOptionTranslation { LanguageCode = language, Name = name },
                    t => db.ProductOptionTranslations.Remove(t));
                // The values need the option's identifier.
                await db.SaveChangesAsync(cancellationToken);

                for (var order = 0; order < choice.Values.Count; order++)
                {
                    var chosen = choice.Values[order];
                    var value = values.SingleOrDefault(v => v.Id == chosen.Id);
                    if (value is null)
                    {
                        value = new ProductOptionValue { ProductId = productId, OptionId = option.Id };
                        db.ProductOptionValues.Add(value);
                    }

                    value.SortOrder = order;
                    value.SwatchHex = chosen.SwatchHex?.ToUpperInvariant();
                    SetNames(value.Translations, chosen.Names,
                        t => t.LanguageCode, (t, name) => t.Name = name,
                        (language, name) => new ProductOptionValueTranslation { LanguageCode = language, Name = name },
                        t => db.ProductOptionValueTranslations.Remove(t));
                }
            }

            product.UpdatedAtUtc = Now;
            audit.Add("product.options_changed", "Product", productId);
            await db.SaveChangesAsync(cancellationToken);
            return (await db.DescribeAsync(productId, cancellationToken))!;
        }, cancellationToken);

    public Task<Result<AdminVariant>> CreateAsync(int productId, VariantCreate input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminVariant>(async () =>
        {
            if (await db.LockProductAsync(productId, cancellationToken) is null)
            {
                return AppError.NotFound;
            }

            var problems = new List<FieldProblem>();
            var sku = CheckSkuAndPrice(problems, input.Sku, input.Price!.Value);
            var combination = await CombinationAsync(productId, input.OptionValueIds!, cancellationToken);
            if (combination is null)
            {
                problems.Add(new FieldProblem("optionValueIds", "not_allowed"));
            }
            else
            {
                var (first, second) = combination.Value;
                if (await db.ProductVariants.AnyAsync(
                    v => v.ProductId == productId && v.Option1ValueId == first && v.Option2ValueId == second,
                    cancellationToken))
                {
                    problems.Add(new FieldProblem("optionValueIds", "already_used"));
                }
            }

            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            var variant = new ProductVariant
            {
                ProductId = productId,
                Sku = sku,
                Price = input.Price.Value,
                Option1ValueId = combination!.Value.First,
                Option2ValueId = combination.Value.Second,
                CreatedAtUtc = Now,
            };
            db.ProductVariants.Add(variant);
            if (await SaveSkuAsync(cancellationToken) is { } refused)
            {
                return refused;
            }

            var stock = input.InitialStock!.Value;
            db.InventoryItems.Add(new InventoryItem { VariantId = variant.Id, Quantity = stock, UpdatedAtUtc = Now });
            if (stock > 0)
            {
                db.StockMovements.Add(new StockMovement
                {
                    VariantId = variant.Id,
                    Type = StockMovementType.Initial,
                    QuantityChange = stock,
                    QuantityAfter = stock,
                    ActorUserId = caller.ActorId,
                    CreatedAtUtc = Now,
                });
            }

            audit.Add("variant.created", Target, variant.Id, new { productId, sku, price = variant.Price, stock });
            await db.SaveChangesAsync(cancellationToken);
            return ProductStore.Variant(variant, stock);
        }, cancellationToken);

    public Task<Result<AdminVariant>> UpdateAsync(
        int productId, int variantId, VariantUpdate input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminVariant>(async () =>
        {
            if (await db.LockProductAsync(productId, cancellationToken) is not { } product
                || await db.ProductVariants.SingleOrDefaultAsync(
                    v => v.Id == variantId && v.ProductId == productId, cancellationToken) is not { } variant)
            {
                return AppError.NotFound;
            }

            var problems = new List<FieldProblem>();
            var sku = CheckSkuAndPrice(problems, input.Sku, input.Price!.Value);
            CatalogSupport.ExpectVersion(db, variant, input.RowVersion, problems);
            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            if (product.Status == ProductStatus.Published && variant.IsActive && !input.IsActive!.Value
                && !await db.ProductVariants.AnyAsync(
                    v => v.ProductId == productId && v.Id != variantId && v.IsActive, cancellationToken))
            {
                return AppError.PublishRequirementsNotMet;
            }

            var before = new { sku = variant.Sku, price = variant.Price, isActive = variant.IsActive };
            variant.Sku = sku;
            variant.Price = input.Price.Value;
            variant.IsActive = input.IsActive!.Value;
            db.Entry(variant).Property(v => v.Sku).IsModified = true;
            audit.Add("variant.updated", Target, variantId,
                new { productId, before, after = new { sku, price = variant.Price, isActive = variant.IsActive } });
            if (await SaveSkuAsync(cancellationToken) is { } refused)
            {
                return refused;
            }

            var stock = await db.InventoryItems.Where(i => i.VariantId == variantId)
                .Select(i => i.Quantity).SingleOrDefaultAsync(cancellationToken);
            return ProductStore.Variant(variant, stock);
        }, cancellationToken);

    private async Task<Failure?> SaveSkuAsync(CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            return null;
        }
        catch (DbUpdateException exception) when (CatalogSupport.Violates(exception, UniqueSku))
        {
            return new Failure(AppError.DuplicateSku);
        }
    }

    private static string CheckSkuAndPrice(List<FieldProblem> problems, string? input, decimal price)
    {
        var sku = input!.Trim();
        if (sku.Length == 0)
        {
            problems.Add(new FieldProblem("sku", "required"));
        }
        else if (sku.Any(char.IsControl))
        {
            problems.Add(new FieldProblem("sku", "invalid_format"));
        }

        if (!PriceRules.IsValid(price))
        {
            problems.Add(new FieldProblem("price", "out_of_range"));
        }

        return sku;
    }

    /// <summary>The variant's two columns, or null unless there is exactly one value of every option.</summary>
    private async Task<(int? First, int? Second)?> CombinationAsync(
        int productId, List<int> valueIds, CancellationToken cancellationToken)
    {
        var options = await db.ProductOptions.Where(o => o.ProductId == productId)
            .OrderBy(o => o.Position).Select(o => o.Id).ToListAsync(cancellationToken);
        var chosen = await db.ProductOptionValues.Where(v => v.ProductId == productId && valueIds.Contains(v.Id))
            .Select(v => new { v.Id, v.OptionId }).ToListAsync(cancellationToken);
        if (valueIds.Count != options.Count || chosen.Count != options.Count
            || options.Any(option => chosen.All(v => v.OptionId != option)))
        {
            return null;
        }

        int? At(int index) => index < options.Count ? chosen.Single(v => v.OptionId == options[index]).Id : null;
        return (At(0), At(1));
    }

    private sealed record Value(int? Id, Dictionary<string, string> Names, string? SwatchHex);

    private sealed record Option(int? Id, Dictionary<string, string> Names, List<Value> Values);

    private static List<Option> Read(OptionsInput input, List<FieldProblem> problems)
    {
        var options = input.Options!.Select((option, i) => new Option(
            option.Id,
            CatalogSupport.Texts(problems, $"options[{i}].name", option.Name, NameLength),
            option.Values!.Select((value, j) => new Value(
                value.Id,
                CatalogSupport.Texts(problems, $"options[{i}].values[{j}].name", value.Name, NameLength),
                value.SwatchHex)).ToList())).ToList();

        // Two choices with one name cannot be told apart.
        Repeated(options.Select((o, i) => (o.Names.GetValueOrDefault("en"), $"options[{i}].name.en")), problems);
        for (var i = 0; i < options.Count; i++)
        {
            var at = i;
            Repeated(options[i].Values.Select((v, j) => (v.Names.GetValueOrDefault("en"), $"options[{at}].values[{j}].name.en")), problems);
        }

        var ids = options.SelectMany(o => o.Values).Select(v => v.Id).OfType<int>().ToList();
        if (ids.Distinct().Count() != ids.Count
            || options.Select(o => o.Id).OfType<int>().GroupBy(id => id).Any(g => g.Count() > 1))
        {
            problems.Add(new FieldProblem("options", "not_allowed"));
        }

        return options;
    }

    private static void Repeated(IEnumerable<(string? Name, string Field)> names, List<FieldProblem> problems)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        problems.AddRange(names.Where(n => n.Name is not null && !seen.Add(n.Name))
            .Select(n => new FieldProblem(n.Field, "already_used")).ToList());
    }

    private static void SetNames<T>(
        List<T> translations,
        Dictionary<string, string> names,
        Func<T, string> language,
        Action<T, string> rename,
        Func<string, string, T> create,
        Action<T> remove)
    {
        foreach (var translation in translations.ToList())
        {
            if (names.TryGetValue(language(translation), out var name))
            {
                rename(translation, name);
            }
            else
            {
                translations.Remove(translation);
                remove(translation);
            }
        }

        translations.AddRange(names
            .Where(n => translations.All(t => language(t) != n.Key))
            .Select(n => create(n.Key, n.Value)));
    }
}
