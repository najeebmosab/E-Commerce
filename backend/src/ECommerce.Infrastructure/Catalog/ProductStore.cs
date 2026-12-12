using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>Loading a product and describing it to the administrator, shared by the product services.</summary>
internal static class ProductStore
{
    /// <summary>
    /// Holds the product's row until the transaction ends. Every change to a product or to what hangs on it
    /// takes this first, so that "may it be published?" cannot be answered from data another request is
    /// changing. It does not change the row's version.
    /// </summary>
    public static async Task<Product?> LockProductAsync(this AppDbContext db, int id, CancellationToken cancellationToken) =>
        (await db.Products.FromSql($"SELECT * FROM Products WITH (UPDLOCK, ROWLOCK) WHERE Id = {id}")
            .ToListAsync(cancellationToken)).SingleOrDefault();

    /// <summary>Loads translations, options, variants and images into an already tracked product.</summary>
    public static async Task LoadPartsAsync(this AppDbContext db, Product product, CancellationToken cancellationToken)
    {
        var entry = db.Entry(product);
        await entry.Collection(p => p.Translations).LoadAsync(cancellationToken);
        await entry.Collection(p => p.Variants).LoadAsync(cancellationToken);
        await entry.Collection(p => p.Images).Query().Include(i => i.Translations).LoadAsync(cancellationToken);
        await entry.Collection(p => p.Options).Query().Include(o => o.Translations).LoadAsync(cancellationToken);
    }

    public static async Task<AdminProduct?> DescribeAsync(this AppDbContext db, int id, CancellationToken cancellationToken)
    {
        var product = await db.Products.AsNoTracking()
            .Include(p => p.Translations)
            .Include(p => p.Options).ThenInclude(o => o.Translations)
            .Include(p => p.Variants)
            .Include(p => p.Images).ThenInclude(i => i.Translations)
            .AsSplitQuery()
            .SingleOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (product is null)
        {
            return null;
        }

        var values = await db.ProductOptionValues.AsNoTracking().Include(v => v.Translations)
            .Where(v => v.ProductId == id).OrderBy(v => v.SortOrder).ThenBy(v => v.Id).ToListAsync(cancellationToken);
        var stock = await db.InventoryItems.AsNoTracking()
            .Where(i => db.ProductVariants.Any(v => v.Id == i.VariantId && v.ProductId == id))
            .ToDictionaryAsync(i => i.VariantId, i => i.Quantity, cancellationToken);

        return new AdminProduct(
            product.Id,
            product.Slug,
            product.Status,
            CatalogSupport.ToText(product.Translations, t => t.LanguageCode, t => t.Name),
            CatalogSupport.ToText(product.Translations, t => t.LanguageCode, t => t.Description),
            product.CategoryId,
            product.BrandId,
            product.Options.OrderBy(o => o.Position).Select(o => new AdminOption(
                o.Id,
                CatalogSupport.ToText(o.Translations, t => t.LanguageCode, t => t.Name),
                values.Where(v => v.OptionId == o.Id).Select(v => new AdminOptionValue(
                    v.Id,
                    CatalogSupport.ToText(v.Translations, t => t.LanguageCode, t => t.Name),
                    v.SwatchHex)).ToList())).ToList(),
            product.Variants.OrderBy(v => v.Id).Select(v => Variant(v, stock.GetValueOrDefault(v.Id))).ToList(),
            product.Images.OrderBy(i => i.SortOrder).ThenBy(i => i.Id).Select(Image).ToList(),
            CatalogSupport.Version(product.RowVersion));
    }

    public static AdminVariant Variant(ProductVariant variant, int stock) => new(
        variant.Id,
        variant.Sku,
        variant.Price,
        variant.IsActive,
        new[] { variant.Option1ValueId, variant.Option2ValueId }.OfType<int>().ToList(),
        stock,
        CatalogSupport.Version(variant.RowVersion));

    public static AdminImage Image(ProductImage image) => new(
        image.Id,
        MediaUrl.For(image.StorageKey),
        CatalogSupport.ToText(image.Translations, t => t.LanguageCode, t => t.AltText),
        image.OptionValueId,
        image.IsPrimary,
        image.SortOrder);
}
