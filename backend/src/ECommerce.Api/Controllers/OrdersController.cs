using ECommerce.Api.Authentication;
using ECommerce.Api.Errors;
using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Orders;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

/// <summary>A customer's own orders. Another customer's order is "not found", never "forbidden".</summary>
[ApiController]
[Route("api/v1/orders")]
[Authorize(Policy = Policies.Customer)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class OrdersController(IOrderService orders) : ControllerBase
{
    private string Language => RequestLanguage.Of(Request);

    /// <summary>Place an order from my cart (T1). A repeat of the same key returns the same order with 200.</summary>
    [HttpPost(Name = "placeOrder")]
    [EndpointRateLimit(RateLimitPolicies.PlaceOrder)]
    [ProducesResponseType<OrderView>(StatusCodes.Status201Created)]
    public async Task<ActionResult<OrderView>> Place(
        PlaceOrderRequest request, [FromHeader(Name = "Idempotency-Key")] string? idempotencyKey,
        CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(idempotencyKey, out var key) || key == Guid.Empty)
        {
            return ApiErrors.Result(HttpContext, StatusCodes.Status400BadRequest, ErrorCodes.IdempotencyKeyRequired);
        }

        var placed = await orders.PlaceAsync(request, key, Language, cancellationToken);
        if (placed.Failure is { } failure)
        {
            return ApiErrors.Result(HttpContext, failure);
        }

        return new ObjectResult(placed.Value!.Order)
        {
            StatusCode = placed.Value.Replayed ? StatusCodes.Status200OK : StatusCodes.Status201Created,
        };
    }

    [HttpGet(Name = "listMyOrders")]
    [ProducesResponseType<OrderPage>(StatusCodes.Status200OK)]
    public async Task<OrderPage> List([FromQuery] OrderQuery query, CancellationToken cancellationToken) =>
        await orders.ListAsync(query, Language, cancellationToken);

    [HttpGet("{orderNumber}", Name = "getMyOrder")]
    [ProducesResponseType<OrderView>(StatusCodes.Status200OK)]
    public async Task<ActionResult<OrderView>> Get(string orderNumber, CancellationToken cancellationToken) =>
        this.Respond(await orders.GetAsync(orderNumber, Language, cancellationToken));

    [HttpGet("{orderNumber}/invoice", Name = "getMyInvoice")]
    [ProducesResponseType<Invoice>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Invoice>> GetInvoice(string orderNumber, CancellationToken cancellationToken) =>
        this.Respond(await orders.GetInvoiceAsync(orderNumber, Language, cancellationToken));
}
