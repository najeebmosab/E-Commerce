namespace ECommerce.Domain.Catalog;

/// <summary>The product life cycle of docs/architecture/STATE_MACHINES.md and BR-CAT-01.</summary>
public static class ProductRules
{
    public static bool CanChange(ProductStatus from, ProductStatus to) => (from, to) switch
    {
        (ProductStatus.Draft, ProductStatus.Published) => true,
        (ProductStatus.Published, ProductStatus.Draft) => true,
        (ProductStatus.Draft or ProductStatus.Published, ProductStatus.Archived) => true,
        (ProductStatus.Archived, ProductStatus.Draft) => true,
        _ => false,
    };

    /// <summary>
    /// Publishing needs an English name, a category, an image and an active priced variant. The product
    /// must be loaded with its translations, variants and images.
    /// </summary>
    public static bool MayBePublished(Product product) =>
        product.Translations.Any(t => t.LanguageCode == Common.LanguageCodes.English && t.Name.Length > 0)
        && product.CategoryId > 0
        && product.Images.Count > 0
        && product.Variants.Any(v => v.IsActive && v.Price > 0);
}
