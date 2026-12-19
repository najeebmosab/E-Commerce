using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Inventory;

namespace ECommerce.Application.Features.Inventory;

public sealed class InventoryQuery
{
    public const string All = "all";
    public const string Low = "low";
    public const string Out = "out";

    /// <summary>Part of a product name in any language, or of a SKU.</summary>
    [MaxLength(100, ErrorMessage = "too_long")]
    public string? Q { get; init; }

    /// <summary>Low includes out of stock: a variant is low at or below the threshold (BR-INV-06).</summary>
    [AllowedValues(All, Low, Out, null, ErrorMessage = "not_allowed")]
    public string? Filter { get; init; }

    [Range(1, 100000, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    /// <summary>Above the cap the cap is used.</summary>
    [Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = ProductQuery.DefaultPageSize;
}

/// <summary>One variant. <paramref name="Options"/> is null when the product has nothing to choose.</summary>
public sealed record InventoryRow(
    int VariantId, string ProductName, string? Options, string Sku, int Quantity, bool IsLowStock, bool IsActive,
    string? ImageUrl);

/// <summary>How many variants match the search under each filter.</summary>
public sealed record InventoryCounts(int All, int Low, int Out);

public sealed record InventoryPage(
    IReadOnlyList<InventoryRow> Items, int Page, int PageSize, int TotalItems, int TotalPages,
    int LowStockThreshold, InventoryCounts Counts);

public sealed class AdjustmentRequest
{
    public const int MaxChange = 1_000_000;
    public const int NoteLength = 500;

    /// <summary>Added to the stock, never the new total. Not zero.</summary>
    [Required(ErrorMessage = "required"), Range(-MaxChange, MaxChange, ErrorMessage = "out_of_range")]
    public int? QuantityChange { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(NoteLength, ErrorMessage = "too_long")]
    public string? Note { get; init; }

    /// <summary>
    /// The same value again with the same request returns the first movement and changes nothing; with a
    /// different request it is refused.
    /// </summary>
    [Required(ErrorMessage = "required")]
    public Guid? ClientRequestId { get; init; }
}

public sealed class MovementQuery
{
    [Range(1, 100000, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    [Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = ProductQuery.DefaultPageSize;
}

public sealed record Movement(
    long Id, StockMovementType Type, int QuantityChange, int QuantityAfter, string? OrderNumber, string? ActorName,
    string? Note, DateTime CreatedAt);

public sealed record MovementPage(IReadOnlyList<Movement> Items, int Page, int PageSize, int TotalItems, int TotalPages);

public interface IInventoryService
{
    Task<InventoryPage> SearchAsync(InventoryQuery query, string language, CancellationToken cancellationToken);
    /// <summary>The variants at or below the threshold, the emptiest first: the dashboard's list, from the same query as the inventory page.</summary>
    Task<IReadOnlyList<InventoryRow>> LowStockAsync(int count, string language, CancellationToken cancellationToken);
    Task<Result<Movement>> AdjustAsync(int variantId, AdjustmentRequest request, CancellationToken cancellationToken);
    Task<Result<MovementPage>> ListMovementsAsync(int variantId, MovementQuery query, CancellationToken cancellationToken);
}
