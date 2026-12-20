using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Catalog;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;

namespace ECommerce.Api.Controllers;

/// <summary>What anyone may see without signing in. Text comes in the language of the request.</summary>
[ApiController]
[Route("api/v1")]
[AllowAnonymous]
public sealed class CatalogController(
    ICategoryService categories, IBrandService brands, IStorefrontService storefront, IMediaStorage media) : ControllerBase
{
    private string Language => RequestLanguage.Of(Request);

    [HttpGet("categories", Name = "listCategories")]
    [OutputCache(PolicyName = CatalogCache.Policy)]
    [ProducesResponseType<CategoryList>(StatusCodes.Status200OK)]
    public async Task<CategoryList> Categories(CancellationToken cancellationToken) =>
        await categories.GetTreeAsync(Language, cancellationToken);

    [HttpGet("brands", Name = "listBrands")]
    [OutputCache(PolicyName = CatalogCache.Policy)]
    [ProducesResponseType<BrandList>(StatusCodes.Status200OK)]
    public async Task<BrandList> Brands(CancellationToken cancellationToken) =>
        await brands.GetPublishedAsync(cancellationToken);

    [HttpGet("store", Name = "getStoreInfo")]
    [OutputCache(PolicyName = CatalogCache.Policy)]
    [ProducesResponseType<StoreInfo>(StatusCodes.Status200OK)]
    public async Task<ActionResult<StoreInfo>> Store(CancellationToken cancellationToken) =>
        this.Respond(await storefront.GetStoreAsync(cancellationToken));

    [HttpGet("products", Name = "listProducts")]
    [OutputCache(PolicyName = CatalogCache.Policy)]
    [ProducesResponseType<ProductPage>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ProductPage>> Products(
        [FromQuery] ProductQuery query, CancellationToken cancellationToken) =>
        this.Respond(await storefront.SearchAsync(query, Language, cancellationToken));

    [HttpGet("products/{slug}", Name = "getProduct")]
    [OutputCache(PolicyName = CatalogCache.Policy)]
    [ProducesResponseType<ProductDetail>(StatusCodes.Status200OK)]
    public async Task<ActionResult<ProductDetail>> Product(string slug, CancellationToken cancellationToken) =>
        this.Respond(await storefront.GetAsync(slug, Language, cancellationToken));

    [HttpGet("media/{storageKey}", Name = "getImage")]
    [ProducesResponseType<FileStreamResult>(StatusCodes.Status200OK, "image/webp")]
    public async Task<IActionResult> Image(string storageKey, [FromQuery] int? w, CancellationToken cancellationToken)
    {
        // Only the listed widths, so that nobody can make the server produce copies without end.
        if (w is { } width && !ImageLimits.ServedWidths.Contains(width))
        {
            return NotFound();
        }

        if (await media.OpenAsync(storageKey, w, cancellationToken) is not { } stream)
        {
            return NotFound();
        }

        // A name is never reused, so the picture behind it never changes.
        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return File(stream, "image/webp");
    }
}
