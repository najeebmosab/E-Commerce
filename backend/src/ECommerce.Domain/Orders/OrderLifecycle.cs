namespace ECommerce.Domain.Orders;

/// <summary>The rules about which state an order is in and what may be done to it (BR-ORD-01 to 04, STATE_MACHINES.md).</summary>
public static class OrderLifecycle
{
    /// <summary>How long an unpaid electronic order is held (BR-PAY-04).</summary>
    public static readonly TimeSpan PaymentWindow = TimeSpan.FromMinutes(30);

    /// <summary>
    /// What a new order starts as: a zero total is settled at once whatever the method (DEC-020), cash on delivery
    /// is confirmed and pays on delivery, and an electronic order waits for its payment.
    /// </summary>
    public static (OrderStatus Status, PaymentStatus Payment) Initial(PaymentMethod method, decimal total) =>
        total == 0 ? (OrderStatus.Confirmed, PaymentStatus.Paid)
        : method == PaymentMethod.CashOnDelivery ? (OrderStatus.Confirmed, PaymentStatus.Pending)
        : (OrderStatus.PendingPayment, PaymentStatus.Pending);

    /// <summary>Before shipment only (BR-ORD-03).</summary>
    public static bool CanCancel(OrderStatus status) =>
        status is OrderStatus.PendingPayment or OrderStatus.Confirmed or OrderStatus.Processing;

    public static bool CanPay(OrderStatus status, PaymentStatus payment, PaymentMethod method, DateTime? deadlineUtc, DateTime nowUtc) =>
        method == PaymentMethod.Electronic && status == OrderStatus.PendingPayment && payment == PaymentStatus.Pending
        && deadlineUtc is { } deadline && nowUtc < deadline;
}

/// <summary>What an administrator may set next (BR-ORD-02). Cancelling is a separate action with its own rules.</summary>
public static class OrderTransitions
{
    public static IReadOnlyList<OrderStatus> Next(OrderStatus from) => from switch
    {
        OrderStatus.Confirmed => [OrderStatus.Processing],
        OrderStatus.Processing => [OrderStatus.Shipped],
        OrderStatus.Shipped => [OrderStatus.Delivered, OrderStatus.DeliveryFailed],
        _ => [],
    };

    /// <summary>What every status an administrator may choose is called in the API, cancelling included.</summary>
    public static IReadOnlyList<OrderStatus> Allowed(OrderStatus from) =>
        OrderLifecycle.CanCancel(from) ? [.. Next(from), OrderStatus.Cancelled] : Next(from);
}
