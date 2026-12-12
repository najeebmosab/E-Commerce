using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Domain.Catalog;

namespace ECommerce.Application.Features.Catalog;

public sealed class ProductInput
{
    [Required(ErrorMessage = "required")]
    public LocalizedText? Name { get; init; }

    /// <summary>Plain text. A language with a description also needs a name.</summary>
    public LocalizedText? Description { get; init; }

    [Required(ErrorMessage = "required")]
    public int? CategoryId { get; init; }

    public int? BrandId { get; init; }

    /// <summary>Required when changing an existing product.</summary>
    public string? RowVersion { get; init; }
}

public sealed class ProductStatusRequest
{
    [Required(ErrorMessage = "required"), EnumDataType(typeof(ProductStatus), ErrorMessage = "not_allowed")]
    public ProductStatus? Status { get; init; }

    [Required(ErrorMessage = "required")]
    public string? RowVersion { get; init; }
}

public sealed class AdminProductQuery
{
    /// <summary>Part of a name in any language, or of a SKU.</summary>
    [MaxLength(100, ErrorMessage = "too_long")]
    public string? Q { get; init; }

    [EnumDataType(typeof(ProductStatus), ErrorMessage = "not_allowed")]
    public ProductStatus? Status { get; init; }

    [Range(1, 100000, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    /// <summary>Above the cap the cap is used.</summary>
    [Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = ProductQuery.DefaultPageSize;
}

/// <summary>One row of the administrator's list. The SKU is that of the first variant.</summary>
public sealed record AdminProductSummary(
    int Id, string Name, ProductStatus Status, string CategoryName, string? BrandName, decimal? PriceFrom,
    int TotalStock, string? ImageUrl, int VariantCount, string? Sku);

/// <summary>How many products match the search, whatever their status.</summary>
public sealed record ProductStatusCounts(int All, int Draft, int Published, int Archived);

public sealed record AdminProductPage(
    IReadOnlyList<AdminProductSummary> Items, int Page, int PageSize, int TotalItems, int TotalPages,
    ProductStatusCounts StatusCounts);

public sealed record AdminOptionValue(int Id, LocalizedText Name, string? SwatchHex);

public sealed record AdminOption(int Id, LocalizedText Name, IReadOnlyList<AdminOptionValue> Values);

public sealed record AdminVariant(
    int Id, string Sku, decimal Price, bool IsActive, IReadOnlyList<int> OptionValueIds, int Stock, string RowVersion);

public sealed record AdminImage(int Id, string Url, LocalizedText Alt, int? OptionValueId, bool IsPrimary, int SortOrder);

public sealed record AdminProduct(
    int Id,
    string Slug,
    ProductStatus Status,
    LocalizedText Name,
    LocalizedText Description,
    int CategoryId,
    int? BrandId,
    IReadOnlyList<AdminOption> Options,
    IReadOnlyList<AdminVariant> Variants,
    IReadOnlyList<AdminImage> Images,
    string RowVersion);

public interface IProductService
{
    Task<AdminProductPage> SearchAsync(AdminProductQuery query, string language, CancellationToken cancellationToken);
    Task<Result<AdminProduct>> GetAsync(int id, CancellationToken cancellationToken);
    Task<Result<AdminProduct>> CreateAsync(ProductInput input, CancellationToken cancellationToken);
    Task<Result<AdminProduct>> UpdateAsync(int id, ProductInput input, CancellationToken cancellationToken);
    Task<Result<AdminProduct>> SetStatusAsync(int id, ProductStatusRequest request, CancellationToken cancellationToken);
}
