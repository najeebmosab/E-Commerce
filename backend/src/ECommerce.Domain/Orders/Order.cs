using ECommerce.Domain.Common;

namespace ECommerce.Domain.Orders;

public enum OrderStatus { PendingPayment, Confirmed, Processing, Shipped, Delivered, DeliveryFailed, Cancelled }

public enum PaymentStatus { Pending, Paid, Voided, RefundRequired, Refunded }

public enum PaymentMethod { CashOnDelivery, Electronic }

/// <summary>Persistence shape only. The state machine and its guarded methods arrive in Stage 07.</summary>
public class Order
{
    public int Id { get; set; }
    public string OrderNumber { get; set; } = null!;
    public Guid CustomerId { get; set; }
    public OrderStatus Status { get; set; }
    public PaymentStatus PaymentStatus { get; set; }
    public PaymentMethod PaymentMethod { get; set; }
    public string LanguageCode { get; set; } = null!;
    public Guid IdempotencyKey { get; set; }
    public byte[] RequestHash { get; set; } = [];
    public decimal Subtotal { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal DeliveryFee { get; set; }
    public decimal GrandTotal { get; set; }
    public decimal TaxRate { get; set; }
    public decimal TaxAmount { get; set; }
    public string Currency { get; set; } = "ILS";
    public string? CouponCode { get; set; }
    public string ShipRecipientName { get; set; } = null!;
    public string ShipPhone { get; set; } = null!;
    public string ShipCity { get; set; } = null!;
    public string ShipStreet { get; set; } = null!;
    public string ShipBuilding { get; set; } = null!;
    public string? ShipPostalCode { get; set; }
    public string? ShipNotes { get; set; }
    public string CustomerName { get; set; } = null!;
    public string CustomerEmail { get; set; } = null!;
    public string SellerName { get; set; } = null!;
    public string SellerEmail { get; set; } = null!;
    public string SellerPhone { get; set; } = null!;
    public string SellerAddress { get; set; } = null!;
    public DateTime PlacedAtUtc { get; set; }
    public DateTime? PaymentExpiresAtUtc { get; set; }
    /// <summary>When the money was collected. Revenue is reported by this time (DEC-049).</summary>
    public DateTime? PaidAtUtc { get; set; }
    public DateTime? StockRestoredAtUtc { get; set; }
    public byte[] RowVersion { get; set; } = [];
    public List<OrderItem> Items { get; } = [];
}

public class OrderItem
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int VariantId { get; set; }
    public int ProductId { get; set; }
    public string Sku { get; set; } = null!;
    public string ProductNameEn { get; set; } = null!;
    public string? ProductNameAr { get; set; }
    public string? ProductNameHe { get; set; }
    public string? OptionsEn { get; set; }
    public string? OptionsAr { get; set; }
    public string? OptionsHe { get; set; }
    public string? ImageStorageKey { get; set; }
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal LineTotal { get; set; }
}

public class OrderStatusHistory
{
    public long Id { get; set; }
    public int OrderId { get; set; }
    public OrderStatus? FromStatus { get; set; }
    public OrderStatus ToStatus { get; set; }
    public PaymentStatus PaymentStatusAfter { get; set; }
    public ActorType ActorType { get; set; }
    public Guid? ActorUserId { get; set; }
    public string? Reason { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class Invoice
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public string InvoiceNumber { get; set; } = null!;
    public DateTime IssuedAtUtc { get; set; }
    public DateTime? CancelledAtUtc { get; set; }
}
