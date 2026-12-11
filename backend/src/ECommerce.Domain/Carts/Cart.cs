namespace ECommerce.Domain.Carts;

public class Cart
{
    public int Id { get; set; }
    public Guid CustomerId { get; set; }
    public Guid? LastMergeKey { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
    public List<CartItem> Items { get; } = [];
}

public class CartItem
{
    public int CartId { get; set; }
    public int VariantId { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPriceSeen { get; set; }
    public DateTime AddedAtUtc { get; set; }
}
