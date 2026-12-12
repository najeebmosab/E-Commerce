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
    Task<Result<AdminProduct>> GetAsync(int id, CancellationToken cancellationToken);
    Task<Result<AdminProduct>> CreateAsync(ProductInput input, CancellationToken cancellationToken);
    Task<Result<AdminProduct>> UpdateAsync(int id, ProductInput input, CancellationToken cancellationToken);
    Task<Result<AdminProduct>> SetStatusAsync(int id, ProductStatusRequest request, CancellationToken cancellationToken);
}
