namespace ECommerce.Domain.Inventory;

public enum StockMovementType { Initial, Adjustment, OrderPlaced, OrderCancelled }

public class InventoryItem
{
    public int VariantId { get; set; }
    public int Quantity { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
}

public class StockMovement
{
    public long Id { get; set; }
    public int VariantId { get; set; }
    public StockMovementType Type { get; set; }
    public int QuantityChange { get; set; }
    public int QuantityAfter { get; set; }
    public int? OrderId { get; set; }
    public Guid? ActorUserId { get; set; }
    public string? Note { get; set; }
    public Guid? ClientRequestId { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}
