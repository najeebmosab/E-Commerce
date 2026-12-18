using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Orders;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/orders")]
public sealed class AdminOrdersController(IAdminOrderService orders) : AdminControllerBase
{
    private string Language => RequestLanguage.Of(Request);

    [HttpGet(Name = "adminListOrders")]
    [ProducesResponseType<AdminOrderPage>(StatusCodes.Status200OK)]
    public async Task<AdminOrderPage> List([FromQuery] AdminOrderQuery query, CancellationToken cancellationToken) =>
        await orders.ListAsync(query, cancellationToken);

    [HttpGet("{orderNumber}", Name = "adminGetOrder")]
    [ProducesResponseType<AdminOrder>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminOrder>> Get(string orderNumber, CancellationToken cancellationToken) =>
        this.Respond(await orders.GetAsync(orderNumber, Language, cancellationToken));

    [HttpPost("{orderNumber}/status", Name = "adminSetOrderStatus")]
    [ProducesResponseType<AdminOrder>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminOrder>> SetStatus(
        string orderNumber, OrderStatusRequest request, CancellationToken cancellationToken) =>
        this.Respond(await orders.SetStatusAsync(orderNumber, request, Language, cancellationToken));

    [HttpPost("{orderNumber}/cancel", Name = "adminCancelOrder")]
    [ProducesResponseType<AdminOrder>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminOrder>> Cancel(
        string orderNumber, AdminCancelRequest request, CancellationToken cancellationToken) =>
        this.Respond(await orders.CancelAsync(orderNumber, request, Language, cancellationToken));

    [HttpPost("{orderNumber}/refunds", Name = "adminRecordRefund")]
    [ProducesResponseType<AdminOrder>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminOrder>> RecordRefund(
        string orderNumber, RefundRequest request, CancellationToken cancellationToken) =>
        this.Respond(await orders.RecordRefundAsync(orderNumber, request, Language, cancellationToken));

    [HttpGet("{orderNumber}/invoice", Name = "adminGetInvoice")]
    [ProducesResponseType<Invoice>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Invoice>> GetInvoice(string orderNumber, CancellationToken cancellationToken) =>
        this.Respond(await orders.GetInvoiceAsync(orderNumber, Language, cancellationToken));
}
