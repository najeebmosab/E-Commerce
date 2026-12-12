using System.Data;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Category = ECommerce.Domain.Catalog.Category;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>Main categories and subcategories, two levels only (BR-CAT-02).</summary>
public sealed class CategoryService(AppDbContext db, TimeProvider time) : ICategoryService
{
    private const int NameLength = 100;
    private const int SlugLength = 110;

    public async Task<CategoryList> GetTreeAsync(string language, CancellationToken cancellationToken)
    {
        var categories = await db.Categories.AsNoTracking().Include(c => c.Translations)
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Id).ToListAsync(cancellationToken);
        var published = db.Products.Where(p => p.Status == ProductStatus.Published);
        var counts = await published.GroupBy(p => p.CategoryId)
            .Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(g => g.Key, g => g.Count, cancellationToken);
        // The picture of a category is the main picture of its newest published product (DEC-066).
        var newest = await published
            .GroupBy(p => p.CategoryId)
            .Select(g => g.OrderByDescending(p => p.PublishedAtUtc).ThenByDescending(p => p.Id)
                .Select(p => new
                {
                    p.CategoryId,
                    p.PublishedAtUtc,
                    Key = p.Images.Where(i => i.IsPrimary).Select(i => i.StorageKey).FirstOrDefault(),
                }).First())
            .ToListAsync(cancellationToken);

        ECommerce.Application.Features.Catalog.Category Node(Category category)
        {
            var children = categories.Where(c => c.ParentId == category.Id).Select(Node).ToList();
            var ids = categories.Where(c => c.ParentId == category.Id).Select(c => c.Id).Append(category.Id).ToHashSet();
            var picture = newest.Where(n => ids.Contains(n.CategoryId) && n.Key != null)
                .OrderByDescending(n => n.PublishedAtUtc).Select(n => n.Key).FirstOrDefault();
            return new(
                category.Id,
                category.Slug,
                CatalogSupport.Pick(category.Translations, language, t => t.LanguageCode, t => t.Name) ?? category.Slug,
                counts.GetValueOrDefault(category.Id) + children.Sum(c => c.ProductCount),
                picture is null ? null : MediaUrl.For(picture),
                children);
        }

        return new CategoryList(categories.Where(c => c.ParentId is null).Select(Node).ToList());
    }

    public async Task<AdminCategoryList> GetAllAsync(CancellationToken cancellationToken)
    {
        var categories = await db.Categories.AsNoTracking().Include(c => c.Translations)
            .OrderBy(c => c.SortOrder).ThenBy(c => c.Id).ToListAsync(cancellationToken);
        var products = await db.Products.GroupBy(p => p.CategoryId)
            .Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(g => g.Key, g => g.Count, cancellationToken);
        var children = categories.Where(c => c.ParentId != null).GroupBy(c => c.ParentId!.Value)
            .ToDictionary(g => g.Key, g => g.Count());
        return new AdminCategoryList(categories
            .Select(c => ToAdmin(c, products.GetValueOrDefault(c.Id), children.GetValueOrDefault(c.Id)))
            .ToList());
    }

    public Task<Result<AdminCategory>> CreateAsync(CategoryInput input, CancellationToken cancellationToken) =>
        // Serializable, so that two requests cannot both find the name free.
        db.InTransactionAsync<AdminCategory>(async () =>
        {
            var problems = new List<FieldProblem>();
            var names = CatalogSupport.Texts(problems, "name", input.Name, NameLength);
            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            if (await CheckPlaceAsync(input.ParentId, names, null, cancellationToken) is { } refused)
            {
                return refused;
            }

            var slug = Slug.From(names["en"], SlugLength, "category");
            var taken = await db.Categories.Where(c => c.Slug.StartsWith(slug)).Select(c => c.Slug).ToListAsync(cancellationToken);
            var category = new Category
            {
                ParentId = input.ParentId,
                Level = (byte)(input.ParentId is null ? 1 : 2),
                Slug = Slug.Unused(slug, taken),
                SortOrder = input.SortOrder
                    ?? (await db.Categories.Where(c => c.ParentId == input.ParentId)
                        .MaxAsync(c => (int?)c.SortOrder, cancellationToken) ?? -1) + 1,
                CreatedAtUtc = time.GetUtcNow().UtcDateTime,
            };
            category.Translations.AddRange(names.Select(n => new CategoryTranslation { LanguageCode = n.Key, Name = n.Value }));
            db.Categories.Add(category);
            await db.SaveChangesAsync(cancellationToken);
            return ToAdmin(category, 0, 0);
        }, cancellationToken, IsolationLevel.Serializable);

    public Task<Result<AdminCategory>> UpdateAsync(int id, CategoryInput input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminCategory>(async () =>
        {
            var category = await db.Categories.Include(c => c.Translations)
                .SingleOrDefaultAsync(c => c.Id == id, cancellationToken);
            if (category is null)
            {
                return AppError.NotFound;
            }

            var problems = new List<FieldProblem>();
            var names = CatalogSupport.Texts(problems, "name", input.Name, NameLength);
            CatalogSupport.ExpectVersion(db, category, input.RowVersion, problems);
            if (input.ParentId == id)
            {
                problems.Add(new FieldProblem("parentId", "not_allowed"));
            }

            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            if (await CheckPlaceAsync(input.ParentId, names, id, cancellationToken) is { } refused)
            {
                return refused;
            }

            var childCount = await db.Categories.CountAsync(c => c.ParentId == id, cancellationToken);
            if (input.ParentId is not null && childCount > 0)
            {
                return AppError.CategoryDepthExceeded;
            }

            category.ParentId = input.ParentId;
            category.Level = (byte)(input.ParentId is null ? 1 : 2);
            category.SortOrder = input.SortOrder ?? category.SortOrder;
            db.Entry(category).Property(c => c.SortOrder).IsModified = true;
            SetNames(category, names);
            await db.SaveChangesAsync(cancellationToken);
            var products = await db.Products.CountAsync(p => p.CategoryId == id, cancellationToken);
            return ToAdmin(category, products, childCount);
        }, cancellationToken, IsolationLevel.Serializable);

    public Task<Result<Done>> DeleteAsync(int id, CancellationToken cancellationToken) =>
        db.InTransactionAsync<Done>(async () =>
        {
            var category = await db.Categories.SingleOrDefaultAsync(c => c.Id == id, cancellationToken);
            if (category is null)
            {
                return AppError.NotFound;
            }

            if (await db.Categories.AnyAsync(c => c.ParentId == id, cancellationToken)
                || await db.Products.AnyAsync(p => p.CategoryId == id, cancellationToken))
            {
                return AppError.InUse;
            }

            db.Categories.Remove(category);
            await db.SaveChangesAsync(cancellationToken);
            return default(Done);
        }, cancellationToken, IsolationLevel.Serializable);

    /// <summary>The parent must be a main category, and the English name free among its children.</summary>
    private async Task<Failure?> CheckPlaceAsync(
        int? parentId, Dictionary<string, string> names, int? self, CancellationToken cancellationToken)
    {
        if (parentId is { } parent)
        {
            var level = await db.Categories.Where(c => c.Id == parent).Select(c => (byte?)c.Level)
                .SingleOrDefaultAsync(cancellationToken);
            if (level is null)
            {
                return CatalogSupport.Invalid([new FieldProblem("parentId", "not_allowed")]);
            }

            if (level != 1)
            {
                return new Failure(AppError.CategoryDepthExceeded);
            }
        }

        var english = names["en"];
        var taken = await db.Categories.AnyAsync(
            c => c.Id != self && c.ParentId == parentId
                && c.Translations.Any(t => t.LanguageCode == "en" && t.Name == english),
            cancellationToken);
        return taken ? new Failure(AppError.DuplicateName) : null;
    }

    private void SetNames(Category category, Dictionary<string, string> names)
    {
        foreach (var translation in category.Translations.ToList())
        {
            if (names.TryGetValue(translation.LanguageCode, out var name))
            {
                translation.Name = name;
            }
            else
            {
                category.Translations.Remove(translation);
                db.CategoryTranslations.Remove(translation);
            }
        }

        category.Translations.AddRange(names
            .Where(n => category.Translations.All(t => t.LanguageCode != n.Key))
            .Select(n => new CategoryTranslation { CategoryId = category.Id, LanguageCode = n.Key, Name = n.Value }));
    }

    private static AdminCategory ToAdmin(Category category, int products, int children) => new(
        category.Id,
        category.ParentId,
        CatalogSupport.ToText(category.Translations, t => t.LanguageCode, t => t.Name),
        category.SortOrder,
        products,
        children,
        CatalogSupport.Version(category.RowVersion));
}
