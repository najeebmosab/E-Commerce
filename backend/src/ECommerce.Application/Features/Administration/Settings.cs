using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Auth;

namespace ECommerce.Application.Features.Administration;

/// <summary>The store settings an administrator edits (BR-SET-01, BR-SET-02). Never a secret (BR-SET-03).</summary>
public sealed record StoreSettingsView(
    string StoreName, string ContactEmail, string ContactPhone, string Address, int LowStockThreshold,
    decimal DeliveryFee, decimal? FreeDeliveryThreshold, decimal TaxRate, bool NotifyOrderConfirmed,
    bool NotifyOrderShipped, bool NotifyOrderDelivered, bool NotifyOrderCancelled, string RowVersion);

/// <summary>
/// The whole document, replaced all or nothing. Money has two decimals; an empty free-delivery threshold means none.</summary>
public sealed class StoreSettingsInput
{
    [Required(ErrorMessage = "required"), MaxLength(100, ErrorMessage = "too_long")]
    public string? StoreName { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(256, ErrorMessage = "too_long")]
    [RegularExpression(Formats.Email, ErrorMessage = "invalid_format")]
    public string? ContactEmail { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(30, ErrorMessage = "too_long")]
    public string? ContactPhone { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(300, ErrorMessage = "too_long")]
    public string? Address { get; init; }

    [Required(ErrorMessage = "required"), Range(0, 1_000_000, ErrorMessage = "out_of_range")]
    public int? LowStockThreshold { get; init; }

    [Required(ErrorMessage = "required"), Range(typeof(decimal), "0", "100000", ErrorMessage = "out_of_range")]
    public decimal? DeliveryFee { get; init; }

    [Range(typeof(decimal), "0", "100000000", ErrorMessage = "out_of_range")]
    public decimal? FreeDeliveryThreshold { get; init; }

    [Required(ErrorMessage = "required"), Range(typeof(decimal), "0", "100", ErrorMessage = "out_of_range")]
    public decimal? TaxRate { get; init; }

    [Required(ErrorMessage = "required")]
    public bool? NotifyOrderConfirmed { get; init; }

    [Required(ErrorMessage = "required")]
    public bool? NotifyOrderShipped { get; init; }

    [Required(ErrorMessage = "required")]
    public bool? NotifyOrderDelivered { get; init; }

    [Required(ErrorMessage = "required")]
    public bool? NotifyOrderCancelled { get; init; }

    [Required(ErrorMessage = "required")]
    public string? RowVersion { get; init; }
}

public interface IStoreSettingsService
{
    Task<StoreSettingsView> GetAsync(CancellationToken cancellationToken);
    Task<Result<StoreSettingsView>> UpdateAsync(StoreSettingsInput input, CancellationToken cancellationToken);
}
