using ECommerce.Api.Authentication;
using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Checkout;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

/// <summary>Checkout is for customers: an administrator does not buy.</summary>
[ApiController]
[Route("api/v1/checkout")]
[Authorize(Policy = Policies.Customer)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class CheckoutController(ICheckoutService checkout) : ControllerBase
{
    /// <summary>The server's price of my cart, with an optional coupon. Stores nothing.</summary>
    [HttpPost("quote", Name = "getQuote")]
    [EndpointRateLimit(RateLimitPolicies.Quote)]
    [ProducesResponseType<Quote>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Quote>> GetQuote(QuoteRequest request, CancellationToken cancellationToken) =>
        this.Respond(await checkout.QuoteAsync(request, RequestLanguage.Of(Request), cancellationToken));
}
