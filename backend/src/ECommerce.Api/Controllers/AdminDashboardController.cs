using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Administration;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/dashboard")]
public sealed class AdminDashboardController(IDashboardService dashboard) : AdminControllerBase
{
    [HttpGet(Name = "getDashboard")]
    [ProducesResponseType<DashboardSummary>(StatusCodes.Status200OK)]
    public async Task<DashboardSummary> Get(CancellationToken cancellationToken) =>
        await dashboard.GetSummaryAsync(RequestLanguage.Of(Request), cancellationToken);

    [HttpGet("sales", Name = "getSalesSeries")]
    [ProducesResponseType<SalesSeries>(StatusCodes.Status200OK)]
    public async Task<SalesSeries> Sales([FromQuery] SalesQuery query, CancellationToken cancellationToken) =>
        await dashboard.GetSalesAsync(query, cancellationToken);
}
