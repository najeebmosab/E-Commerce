using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Catalog;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

/// <summary>What anyone may see without signing in. Text comes in the language of the request.</summary>
[ApiController]
[Route("api/v1")]
[AllowAnonymous]
public sealed class CatalogController(ICategoryService categories, IBrandService brands) : ControllerBase
{
    private string Language => RequestLanguage.Of(Request);

    [HttpGet("categories", Name = "listCategories")]
    [ProducesResponseType<CategoryList>(StatusCodes.Status200OK)]
    public async Task<CategoryList> Categories(CancellationToken cancellationToken) =>
        await categories.GetTreeAsync(Language, cancellationToken);

    [HttpGet("brands", Name = "listBrands")]
    [ProducesResponseType<BrandList>(StatusCodes.Status200OK)]
    public async Task<BrandList> Brands(CancellationToken cancellationToken) =>
        await brands.GetPublishedAsync(cancellationToken);
}
