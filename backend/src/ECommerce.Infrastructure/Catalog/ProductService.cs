using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

public sealed class ProductService(AppDbContext db, AuditTrail audit, TimeProvider time) : IProductService
{
    private const int NameLength = 150;
    private const int DescriptionLength = 4000;
    private const int SlugLength = 150;
    private const string Target = "Product";

    private DateTime Now => time.GetUtcNow().UtcDateTime;

    public async Task<Result<AdminProduct>> GetAsync(int id, CancellationToken cancellationToken) =>
        await db.DescribeAsync(id, cancellationToken) is { } product ? product : AppError.NotFound;

    public Task<Result<AdminProduct>> CreateAsync(ProductInput input, CancellationToken cancellationToken) =>
        // Under the catalog lock, so that two products with one name get different addresses.
        db.InTransactionAsync<AdminProduct>(async () =>
        {
            var problems = new List<FieldProblem>();
            var texts = await CheckAsync(problems, input, cancellationToken);
            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            var slug = Slug.From(texts.Names["en"], SlugLength, "product");
            var taken = await db.Products.Where(p => p.Slug.StartsWith(slug)).Select(p => p.Slug).ToListAsync(cancellationToken);
            var product = new Product
            {
                CategoryId = input.CategoryId!.Value,
                BrandId = input.BrandId,
                Slug = Slug.Unused(slug, taken),
                CreatedAtUtc = Now,
                UpdatedAtUtc = Now,
            };
            product.Translations.AddRange(texts.Names.Select(name => new ProductTranslation
            {
                LanguageCode = name.Key,
                Name = name.Value,
                Description = texts.Descriptions.GetValueOrDefault(name.Key),
            }));
            db.Products.Add(product);
            await db.SaveChangesAsync(cancellationToken);
            audit.Add("product.created", Target, product.Id, new { name = texts.Names["en"] });
            await db.SaveChangesAsync(cancellationToken);
            return (await db.DescribeAsync(product.Id, cancellationToken))!;
        }, cancellationToken, lockCatalog: true);

    public Task<Result<AdminProduct>> UpdateAsync(int id, ProductInput input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminProduct>(async () =>
        {
            if (await db.LockProductAsync(id, cancellationToken) is not { } product)
            {
                return AppError.NotFound;
            }

            await db.Entry(product).Collection(p => p.Translations).LoadAsync(cancellationToken);
            var problems = new List<FieldProblem>();
            var texts = await CheckAsync(problems, input, cancellationToken);
            CatalogSupport.ExpectVersion(db, product, input.RowVersion, problems);
            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            product.CategoryId = input.CategoryId!.Value;
            product.BrandId = input.BrandId;
            // Also writes the row when only a translation changed, so that the version is checked.
            product.UpdatedAtUtc = Now;
            SetTexts(product, texts);
            audit.Add("product.updated", Target, id);
            await db.SaveChangesAsync(cancellationToken);
            return (await db.DescribeAsync(id, cancellationToken))!;
        }, cancellationToken, lockCatalog: true);

    public Task<Result<AdminProduct>> SetStatusAsync(
        int id, ProductStatusRequest request, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminProduct>(async () =>
        {
            if (await db.LockProductAsync(id, cancellationToken) is not { } product)
            {
                return AppError.NotFound;
            }

            var problems = new List<FieldProblem>();
            if (!CatalogSupport.ExpectVersion(db, product, request.RowVersion, problems))
            {
                return CatalogSupport.Invalid(problems);
            }

            // An outdated screen is told so first: what it offers may no longer make sense.
            if (CatalogSupport.Version(product.RowVersion) != request.RowVersion)
            {
                return AppError.ConcurrencyConflict;
            }

            var from = product.Status;
            var to = request.Status!.Value;
            if (!ProductRules.CanChange(from, to))
            {
                return AppError.InvalidTransition;
            }

            if (to == ProductStatus.Published)
            {
                await db.LoadPartsAsync(product, cancellationToken);
                if (!ProductRules.MayBePublished(product))
                {
                    return AppError.PublishRequirementsNotMet;
                }

                product.PublishedAtUtc = Now;
            }

            product.Status = to;
            product.UpdatedAtUtc = Now;
            audit.Add("product.status_changed", Target, id, new { from = from.ToString(), to = to.ToString() });
            await db.SaveChangesAsync(cancellationToken);
            return (await db.DescribeAsync(id, cancellationToken))!;
        }, cancellationToken);

    private sealed record Texts(Dictionary<string, string> Names, Dictionary<string, string> Descriptions);

    private async Task<Texts> CheckAsync(List<FieldProblem> problems, ProductInput input, CancellationToken cancellationToken)
    {
        var names = CatalogSupport.Texts(problems, "name", input.Name, NameLength);
        var descriptions = CatalogSupport.Texts(
            problems, "description", input.Description, DescriptionLength, englishRequired: false);
        // A translation is stored with its name, so a description alone has nowhere to go.
        problems.AddRange(descriptions.Keys
            .Where(language => language != "en" && !names.ContainsKey(language))
            .Where(language => problems.All(p => p.Field != $"name.{language}"))
            .Select(language => new FieldProblem($"name.{language}", "required")));

        if (input.CategoryId is { } category && !await db.Categories.AnyAsync(c => c.Id == category, cancellationToken))
        {
            problems.Add(new FieldProblem("categoryId", "not_allowed"));
        }

        if (input.BrandId is { } brand && !await db.Brands.AnyAsync(b => b.Id == brand, cancellationToken))
        {
            problems.Add(new FieldProblem("brandId", "not_allowed"));
        }

        return new Texts(names, descriptions);
    }

    private void SetTexts(Product product, Texts texts)
    {
        foreach (var translation in product.Translations.ToList())
        {
            if (texts.Names.TryGetValue(translation.LanguageCode, out var name))
            {
                translation.Name = name;
                translation.Description = texts.Descriptions.GetValueOrDefault(translation.LanguageCode);
            }
            else
            {
                product.Translations.Remove(translation);
                db.ProductTranslations.Remove(translation);
            }
        }

        product.Translations.AddRange(texts.Names
            .Where(name => product.Translations.All(t => t.LanguageCode != name.Key))
            .Select(name => new ProductTranslation
            {
                ProductId = product.Id,
                LanguageCode = name.Key,
                Name = name.Value,
                Description = texts.Descriptions.GetValueOrDefault(name.Key),
            }));
    }
}
