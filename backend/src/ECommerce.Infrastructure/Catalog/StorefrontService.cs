using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

public sealed class StorefrontService(AppDbContext db) : IStorefrontService
{
    private const string English = "en";

    public async Task<Result<ProductPage>> SearchAsync(
        ProductQuery query, string language, CancellationToken cancellationToken)
    {
        if (query.MinPrice > query.MaxPrice)
        {
            return CatalogSupport.Invalid([new FieldProblem("maxPrice", "out_of_range")]);
        }

        var found = Filter(query);
        var pageSize = Math.Min(query.PageSize, ProductQuery.MaxStorefrontPageSize);
        var total = await found.CountAsync(cancellationToken);
        // Ties are broken by the identifier, so that every product appears on exactly one page.
        var ordered = query.Sort switch
        {
            "price_asc" => found
                .OrderBy(p => p.Variants.Where(v => v.IsActive).Min(v => v.Price)).ThenBy(p => p.Id),
            "price_desc" => found
                .OrderByDescending(p => p.Variants.Where(v => v.IsActive).Min(v => v.Price)).ThenByDescending(p => p.Id),
            "name" => found
                .OrderBy(p => p.Translations.Where(t => t.LanguageCode == language).Select(t => t.Name).FirstOrDefault()
                    ?? p.Translations.Where(t => t.LanguageCode == English).Select(t => t.Name).FirstOrDefault())
                .ThenBy(p => p.Id),
            _ => found.OrderByDescending(p => p.PublishedAtUtc).ThenByDescending(p => p.Id),
        };
        var ids = await ordered.Skip((query.Page - 1) * pageSize).Take(pageSize)
            .Select(p => p.Id).ToListAsync(cancellationToken);

        var rows = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id))
            .Select(p => new
            {
                p.Id,
                p.Slug,
                Names = p.Translations.Select(t => new { t.LanguageCode, t.Name }).ToList(),
                Brand = db.Brands.Where(b => b.Id == p.BrandId).Select(b => b.Name).FirstOrDefault(),
                // The variants on sale, with whether each has stock: one simple row per variant. Aggregating these in the
                // database (MIN, MAX, COUNT with an EXISTS per group) made SQL Server scan the variant table and spool the
                // inventory index on every list request (PERF audit, B1); the figures are worked out below instead.
                Variants = p.Variants.Where(v => v.IsActive)
                    .Select(v => new { v.Id, v.Price, HasStock = db.InventoryItems.Any(i => i.VariantId == v.Id && i.Quantity > 0) })
                    .ToList(),
                Image = p.Images.Where(i => i.IsPrimary)
                    .Select(i => new
                    {
                        i.Id, i.StorageKey, i.Width, i.Height, i.OptionValueId,
                        Alts = i.Translations.Select(t => new { t.LanguageCode, t.AltText }).ToList(),
                    }).FirstOrDefault(),
            })
            .AsSplitQuery()
            .ToListAsync(cancellationToken);

        // A product whose last active variant was switched off between the id query and this one is left out of the page
        // (instead of failing on an empty list); the totals are those of the moment the page was counted.
        var byId = rows.ToDictionary(r => r.Id);
        var items = ids.Where(byId.ContainsKey).Select(id => byId[id]).Where(row => row.Variants.Count > 0).Select(row =>
        {
            var name = CatalogSupport.Pick(row.Names, language, t => t.LanguageCode, t => t.Name) ?? row.Slug;
            var image = row.Image is null
                ? null
                : new ProductImageView(
                    row.Image.Id,
                    MediaUrl.For(row.Image.StorageKey),
                    CatalogSupport.Pick(row.Image.Alts, language, t => t.LanguageCode, t => t.AltText) ?? name,
                    row.Image.Width,
                    row.Image.Height,
                    row.Image.OptionValueId,
                    true);
            var cheapest = row.Variants.Min(v => v.Price);
            var inStock = row.Variants.Any(v => v.HasStock);
            return new ProductSummary(
                row.Id,
                row.Slug,
                name,
                row.Brand,
                cheapest,
                cheapest != row.Variants.Max(v => v.Price),
                inStock,
                // Set when there is nothing to choose.
                row.Variants.Count == 1 && inStock ? row.Variants[0].Id : null,
                image);
        }).ToList();

        return new ProductPage(items, query.Page, pageSize, total, (total + pageSize - 1) / pageSize);
    }

    public async Task<Result<ProductDetail>> GetAsync(string slug, string language, CancellationToken cancellationToken)
    {
        var product = await Visible().AsNoTracking()
            .Include(p => p.Translations)
            .Include(p => p.Options).ThenInclude(o => o.Translations)
            .Include(p => p.Variants)
            .Include(p => p.Images).ThenInclude(i => i.Translations)
            .AsSplitQuery()
            .SingleOrDefaultAsync(p => p.Slug == slug, cancellationToken);
        if (product is null)
        {
            return AppError.NotFound;
        }

        var values = await db.ProductOptionValues.AsNoTracking().Include(v => v.Translations)
            .Where(v => v.ProductId == product.Id).OrderBy(v => v.SortOrder).ThenBy(v => v.Id)
            .ToListAsync(cancellationToken);
        var stock = await db.InventoryItems.AsNoTracking()
            .Where(i => db.ProductVariants.Any(v => v.Id == i.VariantId && v.ProductId == product.Id))
            .ToDictionaryAsync(i => i.VariantId, i => i.Quantity, cancellationToken);
        var brand = product.BrandId is null
            ? null
            : await db.Brands.Where(b => b.Id == product.BrandId).Select(b => b.Name)
                .SingleOrDefaultAsync(cancellationToken);

        var name = CatalogSupport.Pick(product.Translations, language, t => t.LanguageCode, t => t.Name) ?? product.Slug;
        var variants = product.Variants.Where(v => v.IsActive).OrderBy(v => v.Id)
            .Select(v => new ProductVariantView(
                v.Id,
                v.Sku,
                v.Price,
                new[] { v.Option1ValueId, v.Option2ValueId }.OfType<int>().ToList(),
                stock.GetValueOrDefault(v.Id)))
            .ToList();
        // A value no variant on sale uses is not offered.
        var offered = variants.SelectMany(v => v.OptionValueIds).ToHashSet();

        return new ProductDetail(
            product.Id,
            product.Slug,
            name,
            CatalogSupport.Pick(product.Translations, language, t => t.LanguageCode, t => t.Description),
            product.CategoryId,
            brand,
            product.Options.OrderBy(o => o.Position).Select(o => new ProductOptionView(
                o.Id,
                CatalogSupport.Pick(o.Translations, language, t => t.LanguageCode, t => t.Name) ?? "",
                values.Where(v => v.OptionId == o.Id && offered.Contains(v.Id)).Select(v => new ProductOptionValueView(
                    v.Id,
                    CatalogSupport.Pick(v.Translations, language, t => t.LanguageCode, t => t.Name) ?? "",
                    v.SwatchHex)).ToList())).ToList(),
            variants,
            product.Images.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder).ThenBy(i => i.Id)
                .Select(i => new ProductImageView(
                    i.Id,
                    MediaUrl.For(i.StorageKey),
                    CatalogSupport.Pick(i.Translations, language, t => t.LanguageCode, t => t.AltText) ?? name,
                    i.Width,
                    i.Height,
                    i.OptionValueId,
                    i.IsPrimary))
                .ToList());
    }

    public async Task<Result<StoreInfo>> GetStoreAsync(CancellationToken cancellationToken) =>
        await db.StoreSettings.AsNoTracking()
            .Select(s => new StoreInfo(
                s.StoreName, s.ContactEmail, s.ContactPhone, s.Address, s.DeliveryFee, s.FreeDeliveryThreshold, s.TaxRate))
            .SingleOrDefaultAsync(cancellationToken) is { } store
            ? store
            : AppError.NotFound;

    // Published, with something to buy: publishing requires it and deactivating keeps it.
    private IQueryable<Product> Visible() =>
        db.Products.Where(p => p.Status == ProductStatus.Published && p.Variants.Any(v => v.IsActive));

    private IQueryable<Product> Filter(ProductQuery query)
    {
        var found = Visible();
        if (query.Q?.Trim() is { Length: > 0 } text)
        {
            // In any language: a visitor may type a name they know from elsewhere.
            found = found.Where(p => p.Translations.Any(t => t.Name.Contains(text)));
        }

        if (query.Category is { Length: > 0 } slug)
        {
            var categories = db.Categories.Where(c => c.Slug == slug
                || db.Categories.Any(parent => parent.Id == c.ParentId && parent.Slug == slug));
            found = found.Where(p => categories.Any(c => c.Id == p.CategoryId));
        }

        if (query.BrandId is { Length: > 0 } brands)
        {
            found = found.Where(p => p.BrandId != null && brands.Contains(p.BrandId.Value));
        }

        // One price range for one variant: a product matches if something of it can be bought within it.
        var (min, max) = (query.MinPrice, query.MaxPrice);
        if (min is not null || max is not null)
        {
            found = found.Where(p => p.Variants.Any(v =>
                v.IsActive && (min == null || v.Price >= min) && (max == null || v.Price <= max)));
        }

        if (query.InStock == true)
        {
            found = found.Where(p => p.Variants.Any(v =>
                v.IsActive && db.InventoryItems.Any(i => i.VariantId == v.Id && i.Quantity > 0)));
        }

        return found;
    }
}
