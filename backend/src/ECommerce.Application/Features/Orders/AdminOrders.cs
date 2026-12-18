using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Domain.Orders;

namespace ECommerce.Application.Features.Orders;

public sealed class AdminOrderQuery
{
    /// <summary>Order number, customer name or e-mail.</summary>
    [MaxLength(100, ErrorMessage = "too_long")]
    public string? Q { get; init; }

    public OrderStatus? Status { get; init; }
    public PaymentStatus? PaymentStatus { get; init; }

    /// <summary>Orders with a flagged charge that has not been refunded, whatever their payment status.</summary>
    public bool? NeedsRefund { get; init; }

    public Guid? CustomerId { get; init; }

    [Range(1, 100000, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    [Range(1, 100, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = 20;
}

public sealed record AdminOrderSummary(
    string OrderNumber, string CustomerName, string CustomerEmail, OrderStatus Status, PaymentStatus PaymentStatus,
    PaymentMethod PaymentMethod, DateTime PlacedAt, decimal Total, bool NeedsRefund);

public sealed record AdminOrderPage(
    IReadOnlyList<AdminOrderSummary> Items, int Page, int PageSize, int TotalItems, int TotalPages);

/// <summary>A payment attempt as the administrator sees it, with what is needed to record a refund.</summary>
public sealed record AdminPaymentAttempt(
    int Id, string Status, decimal Amount, string Currency, string? ProviderTransactionId, bool IsApplied,
    bool NeedsRefund, bool Refunded, DateTime CreatedAt, DateTime? CompletedAt);

public sealed record AdminHistoryEntry(
    string? From, string To, string PaymentStatus, string Actor, string? ActorName, string? Reason, DateTime At);

public sealed record AdminOrder(
    OrderView Order, Guid CustomerId, string CustomerName, string CustomerEmail,
    IReadOnlyList<AdminPaymentAttempt> Attempts, IReadOnlyList<AdminHistoryEntry> History,
    IReadOnlyList<OrderStatus> AllowedStatuses, string RowVersion);

public sealed class OrderStatusRequest
{
    [Required(ErrorMessage = "required")]
    public OrderStatus? Status { get; init; }

    [MaxLength(500, ErrorMessage = "too_long")]
    public string? Reason { get; init; }

    [Required(ErrorMessage = "required")]
    public string? RowVersion { get; init; }
}

public sealed class AdminCancelRequest
{
    [MaxLength(500, ErrorMessage = "too_long")]
    public string? Reason { get; init; }

    [Required(ErrorMessage = "required")]
    public string? RowVersion { get; init; }
}

public sealed class RefundRequest
{
    [Required(ErrorMessage = "required"), Range(1, int.MaxValue, ErrorMessage = "out_of_range")]
    public int? PaymentAttemptId { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(500, ErrorMessage = "too_long")]
    public string? Note { get; init; }
}

/// <summary>An administrator's view of orders, and the actions on them (T4, T6, T8).</summary>
public interface IAdminOrderService
{
    Task<AdminOrderPage> ListAsync(AdminOrderQuery query, CancellationToken cancellationToken);
    Task<Result<AdminOrder>> GetAsync(string orderNumber, string language, CancellationToken cancellationToken);
    Task<Result<AdminOrder>> SetStatusAsync(string orderNumber, OrderStatusRequest request, string language, CancellationToken cancellationToken);
    Task<Result<AdminOrder>> CancelAsync(string orderNumber, AdminCancelRequest request, string language, CancellationToken cancellationToken);
    Task<Result<AdminOrder>> RecordRefundAsync(string orderNumber, RefundRequest request, string language, CancellationToken cancellationToken);
    Task<Result<Invoice>> GetInvoiceAsync(string orderNumber, string language, CancellationToken cancellationToken);
}
