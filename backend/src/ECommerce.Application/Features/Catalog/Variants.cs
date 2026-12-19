using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;

namespace ECommerce.Application.Features.Catalog;

public sealed class OptionValueInput
{
    /// <summary>Null for a new value.</summary>
    public int? Id { get; init; }

    [Required(ErrorMessage = "required")]
    public LocalizedText? Name { get; init; }

    /// <summary>A colour as #RRGGBB, for options shown as swatches.</summary>
    [RegularExpression("^#[0-9A-Fa-f]{6}$", ErrorMessage = "invalid_format")]
    public string? SwatchHex { get; init; }
}

public sealed class OptionInput
{
    /// <summary>Null for a new option.</summary>
    public int? Id { get; init; }

    [Required(ErrorMessage = "required")]
    public LocalizedText? Name { get; init; }

    [Required(ErrorMessage = "required"), MinLength(1, ErrorMessage = "required"), MaxLength(50, ErrorMessage = "too_long"),
     ECommerce.Application.Features.Carts.NoNullEntries(ErrorMessage = "required")]
    public List<OptionValueInput>? Values { get; init; }
}

/// <summary>All options of a product, in their order. What is left out is removed.</summary>
public sealed class OptionsInput
{
    [Required(ErrorMessage = "required"), MaxLength(2, ErrorMessage = "out_of_range"),
     ECommerce.Application.Features.Carts.NoNullEntries(ErrorMessage = "required")]
    public List<OptionInput>? Options { get; init; }

    [Required(ErrorMessage = "required")]
    public string? RowVersion { get; init; }
}

public sealed class VariantCreate
{
    [Required(ErrorMessage = "required"), MaxLength(64, ErrorMessage = "too_long")]
    public string? Sku { get; init; }

    [Required(ErrorMessage = "required")]
    public decimal? Price { get; init; }

    /// <summary>One value of each option of the product.</summary>
    [Required(ErrorMessage = "required"), MaxLength(2, ErrorMessage = "out_of_range")]
    public List<int>? OptionValueIds { get; init; }

    [Required(ErrorMessage = "required"), Range(0, 1_000_000, ErrorMessage = "out_of_range")]
    public int? InitialStock { get; init; }
}

public sealed class VariantUpdate
{
    [Required(ErrorMessage = "required"), MaxLength(64, ErrorMessage = "too_long")]
    public string? Sku { get; init; }

    [Required(ErrorMessage = "required")]
    public decimal? Price { get; init; }

    [Required(ErrorMessage = "required")]
    public bool? IsActive { get; init; }

    [Required(ErrorMessage = "required")]
    public string? RowVersion { get; init; }
}

public interface IVariantService
{
    Task<Result<AdminProduct>> SetOptionsAsync(int productId, OptionsInput input, CancellationToken cancellationToken);
    Task<Result<AdminVariant>> CreateAsync(int productId, VariantCreate input, CancellationToken cancellationToken);
    Task<Result<AdminVariant>> UpdateAsync(int productId, int variantId, VariantUpdate input, CancellationToken cancellationToken);
}
