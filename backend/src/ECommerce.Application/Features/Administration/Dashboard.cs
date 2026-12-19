using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Features.Inventory;
using ECommerce.Application.Features.Orders;

namespace ECommerce.Application.Features.Administration;

/// <summary>
/// The administrator's overview (BR-DSH-01, BR-DSH-02). Every figure is computed on the server: revenue by the
/// day the money was collected, refunds by the day they were recorded, in Asia/Jerusalem days.
/// </summary>
public sealed record DashboardSummary(
    decimal GrossRevenue, decimal RefundedAmount, decimal NetRevenue, long TotalOrders, long TotalCustomers,
    long OrdersNeedingRefund, IReadOnlyList<AdminOrderSummary> RecentOrders, IReadOnlyList<InventoryRow> LowStock,
    IReadOnlyList<BestSeller> BestSellers);

public sealed record BestSeller(int ProductId, string Name, long UnitsSold);

/// <param name="Date">The Asia/Jerusalem calendar day, as yyyy-MM-dd.</param>
public sealed record SalesDay(string Date, decimal GrossRevenue, decimal RefundedAmount, decimal NetRevenue, long OrderCount);

public sealed record SalesSeries(
    IReadOnlyList<SalesDay> Days, decimal GrossRevenue, decimal RefundedAmount, decimal NetRevenue, long OrderCount);

public sealed class SalesQuery
{
    public const int Week = 7;
    public const int Month = 30;

    [AllowedValues(Week, Month, ErrorMessage = "not_allowed")]
    public int Days { get; init; } = Week;
}

public interface IDashboardService
{
    Task<DashboardSummary> GetSummaryAsync(string language, CancellationToken cancellationToken);
    Task<SalesSeries> GetSalesAsync(SalesQuery query, CancellationToken cancellationToken);
}
