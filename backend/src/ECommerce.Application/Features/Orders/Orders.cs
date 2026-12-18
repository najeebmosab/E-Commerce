using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Domain.Orders;

namespace ECommerce.Application.Features.Orders;

/// <summary>What the customer decides when ordering: where, how to pay, which coupon, and the total they were shown.</summary>
public sealed class PlaceOrderRequest
{
    [Required(ErrorMessage = "required"), Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int? AddressId { get; init; }

    [Required(ErrorMessage = "required")]
    public PaymentMethod? PaymentMethod { get; init; }

    [MaxLength(32, ErrorMessage = "too_long")]
    public string? CouponCode { get; init; }

    /// <summary>The total on the screen. Never the price: the server works the price out and refuses a difference.</summary>
    [Required(ErrorMessage = "required"), Range(0, 100000000, ErrorMessage = "out_of_range")]
    public decimal? ExpectedTotal { get; init; }
}

public sealed record OrderLine(
    int VariantId, string Sku, string ProductName, string? Options, string? ImageUrl, decimal UnitPrice, int Quantity,
    decimal LineTotal);

public sealed record OrderAddress(
    string RecipientName, string Phone, string City, string Street, string Building, string? PostalCode, string? Notes);

/// <summary>One try at paying. The provider's own references are never shown to the customer.</summary>
public sealed record PaymentAttemptView(int Number, string Status, decimal Amount, DateTime CreatedAt, DateTime? CompletedAt);

public sealed record TimelineEntry(string Status, string PaymentStatus, DateTime At, string? Reason);

public sealed record OrderView(
    string OrderNumber, OrderStatus Status, PaymentStatus PaymentStatus, PaymentMethod PaymentMethod, DateTime PlacedAt,
    DateTime? PaymentExpiresAt, IReadOnlyList<OrderLine> Lines, decimal Subtotal, decimal Discount, string? CouponCode,
    decimal DeliveryFee, decimal Total, decimal TaxRate, decimal TaxAmount, bool TaxIncluded, OrderAddress Address,
    IReadOnlyList<PaymentAttemptView> Attempts, IReadOnlyList<TimelineEntry> Timeline, bool CanCancel, bool CanPay,
    bool HasInvoice);

public sealed record OrderSummary(
    string OrderNumber, OrderStatus Status, PaymentStatus PaymentStatus, PaymentMethod PaymentMethod, DateTime PlacedAt,
    decimal Total, int ItemCount, string FirstItemName, string? FirstItemImageUrl);

public sealed record OrderPage(IReadOnlyList<OrderSummary> Items, int Page, int PageSize, int TotalItems, int TotalPages);

public sealed class OrderQuery
{
    [Range(1, 100000, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    [Range(1, 100, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = 20;
}

/// <summary>The printable demonstration invoice, from the order's own figures (BR-PRC-07).</summary>
public sealed record Invoice(
    string InvoiceNumber, DateTime IssuedAt, DateTime? CancelledAt, string SellerName, string SellerEmail,
    string SellerPhone, string SellerAddress, string CustomerName, string CustomerEmail, OrderView Order,
    bool IsDemonstration);

/// <param name="Replayed">True when the key had already placed this order: nothing new was created.</param>
public sealed record PlacedOrder(OrderView Order, bool Replayed);

public interface IOrderService
{
    /// <summary>T1. Everything or nothing: stock, coupon use, order, history, invoice and the emptied cart.</summary>
    Task<Result<PlacedOrder>> PlaceAsync(
        PlaceOrderRequest request, Guid idempotencyKey, string language, CancellationToken cancellationToken);

    Task<OrderPage> ListAsync(OrderQuery query, string language, CancellationToken cancellationToken);
    Task<Result<OrderView>> GetAsync(string orderNumber, string language, CancellationToken cancellationToken);

    /// <summary>T4. Cancelling a cancelled order returns it unchanged.</summary>
    Task<Result<OrderView>> CancelAsync(string orderNumber, string language, CancellationToken cancellationToken);

    Task<Result<Invoice>> GetInvoiceAsync(string orderNumber, string language, CancellationToken cancellationToken);
}
