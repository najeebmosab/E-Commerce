namespace ECommerce.Domain.Settings;

/// <summary>A single row (Id = 1). Never holds secrets (BR-SET-03).</summary>
public class StoreSettings
{
    public const byte SingletonId = 1;

    public byte Id { get; set; } = SingletonId;
    public string StoreName { get; set; } = null!;
    public string ContactEmail { get; set; } = null!;
    public string ContactPhone { get; set; } = null!;
    public string Address { get; set; } = null!;
    public int LowStockThreshold { get; set; } = 5;
    public decimal DeliveryFee { get; set; }
    public decimal? FreeDeliveryThreshold { get; set; }
    public decimal TaxRate { get; set; } = 18m;
    public bool NotifyOrderConfirmed { get; set; } = true;
    public bool NotifyOrderShipped { get; set; } = true;
    public bool NotifyOrderDelivered { get; set; } = true;
    public bool NotifyOrderCancelled { get; set; } = true;
    public DateTime UpdatedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
}
