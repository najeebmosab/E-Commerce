using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;

namespace ECommerce.Application.Features.Catalog;

public sealed class BrandInput
{
    /// <summary>A brand's name is the same in every language.</summary>
    [Required(ErrorMessage = "required"), MaxLength(100, ErrorMessage = "too_long")]
    public string? Name { get; init; }

    /// <summary>Required when renaming.</summary>
    public string? RowVersion { get; init; }
}

public sealed record Brand(int Id, string Name);

public sealed record BrandList(IReadOnlyList<Brand> Items);

public sealed record AdminBrand(int Id, string Name, int ProductCount, string RowVersion);

public sealed record AdminBrandList(IReadOnlyList<AdminBrand> Items);

public interface IBrandService
{
    /// <summary>The brands that have something to buy.</summary>
    Task<BrandList> GetPublishedAsync(CancellationToken cancellationToken);
    Task<AdminBrandList> GetAllAsync(CancellationToken cancellationToken);
    Task<Result<AdminBrand>> CreateAsync(BrandInput input, CancellationToken cancellationToken);
    Task<Result<AdminBrand>> UpdateAsync(int id, BrandInput input, CancellationToken cancellationToken);
    Task<Result<Done>> DeleteAsync(int id, CancellationToken cancellationToken);
}
