using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;

namespace ECommerce.Application.Features.Carts;

public static class CartLimits
{
    /// <summary>Distinct variants in one cart, held in the browser or on the server.</summary>
    public const int MaxLines = 50;

    /// <summary>Of one variant; the database refuses more.</summary>
    public const int MaxQuantity = 999;
}

/// <summary>Every entry of the array or list is an object: `[null]` is not a line.</summary>
public sealed class NoNullEntriesAttribute : ValidationAttribute
{
    public override bool IsValid(object? value) =>
        value is not System.Collections.IEnumerable entries || value is string || entries.Cast<object?>().All(e => e is not null);
}

/// <summary>What the client may say about a line: which variant and how many. Never a price.</summary>
public sealed class CartItemInput
{
    [Required(ErrorMessage = "required"), Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int? VariantId { get; init; }

    [Required(ErrorMessage = "required"), Range(1, CartLimits.MaxQuantity, ErrorMessage = "out_of_range")]
    public int? Quantity { get; init; }
}

public sealed class CartQuantityInput
{
    [Required(ErrorMessage = "required"), Range(1, CartLimits.MaxQuantity, ErrorMessage = "out_of_range")]
    public int? Quantity { get; init; }
}

public sealed class GuestCartRequest
{
    [Required(ErrorMessage = "required"), MaxLength(CartLimits.MaxLines, ErrorMessage = "too_long")]
    [NoNullEntries(ErrorMessage = "required")]
    public CartItemInput[]? Items { get; init; }
}

public sealed class CartMergeRequest
{
    [Required(ErrorMessage = "required")]
    public Guid? MergeKey { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(CartLimits.MaxLines, ErrorMessage = "too_long")]
    [NoNullEntries(ErrorMessage = "required")]
    public CartItemInput[]? Items { get; init; }
}

public static class CartIssues
{
    public const string None = "none";
    public const string PriceChanged = "price_changed";
    public const string QuantityCapped = "quantity_capped";
    public const string Unavailable = "unavailable";
}

/// <summary>
/// One line at the current price. <paramref name="Quantity"/> is what the cart holds, even when it is more than
/// <paramref name="AvailableQuantity"/>: the customer changes it, and checkout waits until then (AC-CART-05).
/// A product that was never on sale has no name, slug or price here.
/// </summary>
public sealed record CartLine(
    int VariantId, string ProductSlug, string ProductName, string? Options, ProductImageView? Image,
    decimal UnitPrice, decimal? PreviousUnitPrice, int Quantity, int AvailableQuantity, decimal LineTotal, string Issue);

public sealed record Cart(
    IReadOnlyList<CartLine> Lines, decimal Subtotal, decimal DeliveryFee, decimal? FreeDeliveryRemaining,
    decimal Total, bool CanCheckout);

public static class MergeReasons
{
    public const string Capped = "capped";
    public const string Removed = "removed";
}

/// <param name="Quantity">How many the cart holds after the merge.</param>
public sealed record MergeAdjustment(int VariantId, string ProductName, string Reason, int Quantity);

public sealed record CartMergeResult(Cart Cart, IReadOnlyList<MergeAdjustment> Adjustments);

/// <summary>Prices and stock always come from the database (BR-CART-04). Nothing here reserves stock.</summary>
public interface ICartService
{
    /// <summary>Prices a browser-held cart. Stores nothing.</summary>
    Task<Cart> PreviewAsync(GuestCartRequest request, string language, CancellationToken cancellationToken);

    Task<Cart> GetAsync(string language, CancellationToken cancellationToken);
    Task<Result<Cart>> AddAsync(CartItemInput item, string language, CancellationToken cancellationToken);
    Task<Result<Cart>> SetQuantityAsync(int variantId, int quantity, string language, CancellationToken cancellationToken);
    Task<Cart> RemoveAsync(int variantId, string language, CancellationToken cancellationToken);
    Task<Result<CartMergeResult>> MergeAsync(CartMergeRequest request, string language, CancellationToken cancellationToken);
}
