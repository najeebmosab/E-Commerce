using ECommerce.Application.Common;
using ECommerce.Application.Features.Administration;
using ECommerce.Application.Features.Inventory;
using ECommerce.Application.Features.Orders;
using ECommerce.Domain.Common;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Identity;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Administration;

/// <summary>
/// The figures of BR-DSH-01 and BR-DSH-02, all read-only and all computed here: gross is the grand total of orders
/// by the time they were paid (DEC-049), refunds count on the day they were recorded and only for charges that were
/// counted as revenue (DEC-056), net is the difference and may be negative. Orders are counted by the day they were
/// placed, never the cancelled or the unpaid ones (DEC-014).
/// </summary>
internal sealed class DashboardService(
    AppDbContext db, IAdminOrderService orders, IInventoryService inventory, ReportingDays days, TimeProvider time,
    DashboardSummaryCache cache)
    : IDashboardService
{
    public const int RecentOrderCount = 10;
    public const int LowStockCount = 10;
    public const int BestSellerCount = 5;

    private IQueryable<decimal> Collected() => db.Orders.Where(o => o.PaidAtUtc != null).Select(o => o.GrandTotal);

    private IQueryable<decimal> Refunded() =>
        from refund in db.Refunds
        join attempt in db.PaymentAttempts on refund.PaymentAttemptId equals attempt.Id
        where attempt.IsApplied
        select refund.Amount;

    private static IQueryable<Order> Counted(IQueryable<Order> source) =>
        source.Where(o => o.Status != OrderStatus.Cancelled && o.Status != OrderStatus.PendingPayment);

    public Task<DashboardSummary> GetSummaryAsync(string language, CancellationToken cancellationToken) =>
        cache.GetOrAddAsync(language, () => LoadSummaryAsync(language, cancellationToken), cancellationToken);

    private async Task<DashboardSummary> LoadSummaryAsync(string language, CancellationToken cancellationToken)
    {
        // One command after another on the one connection: the context does not run two at once.
        var gross = await Collected().SumAsync(cancellationToken);
        var refunded = await Refunded().SumAsync(cancellationToken);
        var totalOrders = await Counted(db.Orders).LongCountAsync(cancellationToken);
        var totalCustomers = await db.UserRoles.LongCountAsync(
            link => db.Roles.Any(role => role.Id == link.RoleId && role.Name == RoleNames.Customer), cancellationToken);
        var needingRefund = await db.Orders.LongCountAsync(
            o => db.PaymentAttempts.Any(a => a.OrderId == o.Id && a.NeedsRefund
                && !db.Refunds.Any(r => r.PaymentAttemptId == a.Id)), cancellationToken);
        var recent = await orders.ListAsync(new AdminOrderQuery { PageSize = RecentOrderCount }, cancellationToken);
        var low = await inventory.LowStockAsync(LowStockCount, language, cancellationToken);
        return new DashboardSummary(
            gross, refunded, gross - refunded, totalOrders, totalCustomers, needingRefund, recent.Items, low,
            await BestSellersAsync(language, cancellationToken));
    }

    private async Task<IReadOnlyList<BestSeller>> BestSellersAsync(string language, CancellationToken cancellationToken)
    {
        const string english = LanguageCodes.English;
        // Units of paid orders that are not cancelled; equal figures are ordered by name, then by product.
        return await (
                from item in db.OrderItems
                join order in db.Orders on item.OrderId equals order.Id
                where order.PaymentStatus == PaymentStatus.Paid && order.Status != OrderStatus.Cancelled
                group item by item.ProductId into sold
                select new
                {
                    ProductId = sold.Key,
                    Units = sold.Sum(i => (long)i.Quantity),
                    Name = db.ProductTranslations.Where(t => t.ProductId == sold.Key && t.LanguageCode == language)
                            .Select(t => t.Name).FirstOrDefault()
                        ?? db.ProductTranslations.Where(t => t.ProductId == sold.Key && t.LanguageCode == english)
                            .Select(t => t.Name).FirstOrDefault(),
                })
            .OrderByDescending(s => s.Units).ThenBy(s => s.Name).ThenBy(s => s.ProductId)
            .Take(BestSellerCount)
            .Select(s => new BestSeller(s.ProductId, s.Name ?? "", s.Units))
            .ToListAsync(cancellationToken);
    }

    public async Task<SalesSeries> GetSalesAsync(SalesQuery query, CancellationToken cancellationToken)
    {
        var window = days.LastDays(time.GetUtcNow().UtcDateTime, query.Days);
        var rangeStart = days.StartOfDayUtc(window[0]);
        var rangeEnd = days.StartOfDayUtc(window[^1].AddDays(1));

        var paid = await db.Orders.Where(o => o.PaidAtUtc >= rangeStart && o.PaidAtUtc < rangeEnd)
            .Select(o => new { At = o.PaidAtUtc!.Value, o.GrandTotal }).ToListAsync(cancellationToken);
        var refunds = await (
                from refund in db.Refunds
                join attempt in db.PaymentAttempts on refund.PaymentAttemptId equals attempt.Id
                where attempt.IsApplied && refund.RecordedAtUtc >= rangeStart && refund.RecordedAtUtc < rangeEnd
                select new { At = refund.RecordedAtUtc, refund.Amount })
            .ToListAsync(cancellationToken);
        var placed = await Counted(db.Orders.Where(o => o.PlacedAtUtc >= rangeStart && o.PlacedAtUtc < rangeEnd))
            .Select(o => o.PlacedAtUtc).ToListAsync(cancellationToken);

        var grossByDay = paid.GroupBy(p => days.DateOf(p.At)).ToDictionary(g => g.Key, g => g.Sum(p => p.GrandTotal));
        var refundByDay = refunds.GroupBy(r => days.DateOf(r.At)).ToDictionary(g => g.Key, g => g.Sum(r => r.Amount));
        var countByDay = placed.GroupBy(days.DateOf).ToDictionary(g => g.Key, g => (long)g.Count());

        var series = window.Select(day =>
        {
            var gross = grossByDay.GetValueOrDefault(day);
            var refund = refundByDay.GetValueOrDefault(day);
            return new SalesDay(ReportingDays.Format(day), gross, refund, gross - refund, countByDay.GetValueOrDefault(day));
        }).ToList();
        var totalGross = series.Sum(d => d.GrossRevenue);
        var totalRefunded = series.Sum(d => d.RefundedAmount);
        return new SalesSeries(series, totalGross, totalRefunded, totalGross - totalRefunded, series.Sum(d => d.OrderCount));
    }
}
