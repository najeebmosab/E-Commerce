using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;

namespace ECommerce.Application.Features.Catalog;

/// <summary>The query string of the storefront's product list (BR-CAT-07).</summary>
public sealed class ProductQuery
{
    public const int DefaultPageSize = 20;
    public const int MaxPageSize = 100;

    /// <summary>The storefront's own, smaller cap (API contract).</summary>
    public const int MaxStorefrontPageSize = 48;

    [MaxLength(100, ErrorMessage = "too_long")]
    public string? Q { get; init; }

    /// <summary>A category's slug. A main category includes its subcategories.</summary>
    [MaxLength(200, ErrorMessage = "too_long")]
    public string? Category { get; init; }

    [MaxLength(50, ErrorMessage = "too_long")]
    public int[]? BrandId { get; init; }

    [Range(0, 9999999.99, ErrorMessage = "out_of_range")]
    public decimal? MinPrice { get; init; }

    [Range(0, 9999999.99, ErrorMessage = "out_of_range")]
    public decimal? MaxPrice { get; init; }

    public bool? InStock { get; init; }

    [AllowedValues("newest", "price_asc", "price_desc", "name", null, ErrorMessage = "not_allowed")]
    public string? Sort { get; init; }

    [Range(1, 100000, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    /// <summary>Above the cap the cap is used.</summary>
    [Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = DefaultPageSize;
}

public sealed record ProductImageView(
    int Id, string Url, string Alt, int Width, int Height, int? OptionValueId, bool IsPrimary);

public sealed record ProductSummary(
    int Id, string Slug, string Name, string? BrandName, decimal PriceFrom, bool HasPriceRange, bool InStock,
    int? DefaultVariantId, ProductImageView? Image);

public sealed record ProductPage(
    IReadOnlyList<ProductSummary> Items, int Page, int PageSize, int TotalItems, int TotalPages);

public sealed record ProductOptionValueView(int Id, string Name, string? SwatchHex);

public sealed record ProductOptionView(int Id, string Name, IReadOnlyList<ProductOptionValueView> Values);

public sealed record ProductVariantView(
    int Id, string Sku, decimal Price, IReadOnlyList<int> OptionValueIds, int AvailableQuantity);

public sealed record ProductDetail(
    int Id, string Slug, string Name, string? Description, int CategoryId, string? BrandName,
    IReadOnlyList<ProductOptionView> Options, IReadOnlyList<ProductVariantView> Variants,
    IReadOnlyList<ProductImageView> Images);

/// <summary>What anyone may see about the store (FR-SET-01).</summary>
public sealed record StoreInfo(
    string Name, string ContactEmail, string ContactPhone, string Address, decimal DeliveryFee,
    decimal? FreeDeliveryThreshold, decimal TaxRate);

/// <summary>Published products only. Everything else does not exist here.</summary>
public interface IStorefrontService
{
    Task<Result<ProductPage>> SearchAsync(ProductQuery query, string language, CancellationToken cancellationToken);
    Task<Result<ProductDetail>> GetAsync(string slug, string language, CancellationToken cancellationToken);
    Task<Result<StoreInfo>> GetStoreAsync(CancellationToken cancellationToken);
}
