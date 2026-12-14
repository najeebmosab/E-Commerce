using ECommerce.Api.Authentication;
using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Carts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

/// <summary>
/// A customer's cart, and the price of a guest's. Administrators do not buy, so everything that keeps a cart is
/// for customers only.
/// </summary>
[ApiController]
[Route("api/v1/cart")]
[Authorize(Policy = Policies.Customer)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class CartController(ICartService carts) : ControllerBase
{
    private string Language => RequestLanguage.Of(Request);

    /// <summary>Price and check a browser-held guest cart. Stores nothing.</summary>
    [HttpPost("preview", Name = "previewGuestCart")]
    [AllowAnonymous]
    [EndpointRateLimit(RateLimitPolicies.CartPreview)]
    [ProducesResponseType<Cart>(StatusCodes.Status200OK)]
    public async Task<Cart> Preview(GuestCartRequest request, CancellationToken cancellationToken) =>
        await carts.PreviewAsync(request, Language, cancellationToken);

    [HttpGet(Name = "getCart")]
    [ProducesResponseType<Cart>(StatusCodes.Status200OK)]
    public async Task<Cart> Get(CancellationToken cancellationToken) =>
        await carts.GetAsync(Language, cancellationToken);

    [HttpPost("items", Name = "addCartItem")]
    [ProducesResponseType<Cart>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Cart>> Add(CartItemInput item, CancellationToken cancellationToken) =>
        this.Respond(await carts.AddAsync(item, Language, cancellationToken));

    /// <summary>Set a line's quantity; also accepts the current price as seen.</summary>
    [HttpPut("items/{variantId:int}", Name = "setCartItemQuantity")]
    [ProducesResponseType<Cart>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Cart>> SetQuantity(
        int variantId, CartQuantityInput input, CancellationToken cancellationToken) =>
        this.Respond(await carts.SetQuantityAsync(variantId, input.Quantity!.Value, Language, cancellationToken));

    [HttpDelete("items/{variantId:int}", Name = "removeCartItem")]
    [ProducesResponseType<Cart>(StatusCodes.Status200OK)]
    public async Task<Cart> Remove(int variantId, CancellationToken cancellationToken) =>
        await carts.RemoveAsync(variantId, Language, cancellationToken);

    /// <summary>Merge the guest cart after sign-in; the same mergeKey again changes nothing.</summary>
    [HttpPost("merge", Name = "mergeGuestCart")]
    [ProducesResponseType<CartMergeResult>(StatusCodes.Status200OK)]
    public async Task<ActionResult<CartMergeResult>> Merge(CartMergeRequest request, CancellationToken cancellationToken) =>
        this.Respond(await carts.MergeAsync(request, Language, cancellationToken));
}
