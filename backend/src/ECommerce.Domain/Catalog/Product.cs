namespace ECommerce.Domain.Catalog;

public enum ProductStatus { Draft, Published, Archived }

public class Product
{
    public int Id { get; set; }
    public int CategoryId { get; set; }
    public int? BrandId { get; set; }
    public string Slug { get; set; } = null!;
    public ProductStatus Status { get; set; } = ProductStatus.Draft;
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
    public DateTime? PublishedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
    public List<ProductTranslation> Translations { get; } = [];
    public List<ProductOption> Options { get; } = [];
    public List<ProductVariant> Variants { get; } = [];
    public List<ProductImage> Images { get; } = [];
}

public class ProductTranslation
{
    public int ProductId { get; set; }
    public string LanguageCode { get; set; } = null!;
    public string Name { get; set; } = null!;
    public string? Description { get; set; }
}

public class ProductOption
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public byte Position { get; set; }
    public List<ProductOptionTranslation> Translations { get; } = [];
}

public class ProductOptionTranslation
{
    public int OptionId { get; set; }
    public string LanguageCode { get; set; } = null!;
    public string Name { get; set; } = null!;
}

public class ProductOptionValue
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public int OptionId { get; set; }
    public int SortOrder { get; set; }
    public string? SwatchHex { get; set; }
    public List<ProductOptionValueTranslation> Translations { get; } = [];
}

public class ProductOptionValueTranslation
{
    public int OptionValueId { get; set; }
    public string LanguageCode { get; set; } = null!;
    public string Name { get; set; } = null!;
}

public class ProductVariant
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string Sku { get; set; } = null!;
    public int? Option1ValueId { get; set; }
    public int? Option2ValueId { get; set; }
    public decimal Price { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
}

public class ProductImage
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public int? OptionValueId { get; set; }
    public string StorageKey { get; set; } = null!;
    public string ContentType { get; set; } = null!;
    public int SizeBytes { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
    public bool IsPrimary { get; set; }
    public int SortOrder { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public List<ProductImageTranslation> Translations { get; } = [];
}

public class ProductImageTranslation
{
    public int ImageId { get; set; }
    public string LanguageCode { get; set; } = null!;
    public string AltText { get; set; } = null!;
}
