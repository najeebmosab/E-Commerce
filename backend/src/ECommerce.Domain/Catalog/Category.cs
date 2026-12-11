namespace ECommerce.Domain.Catalog;

public class Category
{
    public int Id { get; set; }
    public int? ParentId { get; set; }
    public byte Level { get; set; }
    public string Slug { get; set; } = null!;
    public int SortOrder { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
    public List<CategoryTranslation> Translations { get; } = [];
}

public class CategoryTranslation
{
    public int CategoryId { get; set; }
    public string LanguageCode { get; set; } = null!;
    public string Name { get; set; } = null!;
}

public class Brand
{
    public int Id { get; set; }
    public string Name { get; set; } = null!;
    public DateTime CreatedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
