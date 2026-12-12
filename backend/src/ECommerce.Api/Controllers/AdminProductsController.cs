using ECommerce.Application.Features.Catalog;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/products")]
public sealed class AdminProductsController(IProductService products, IVariantService variants) : AdminControllerBase
{
    [HttpGet("{productId:int}", Name = "adminGetProduct")]
    [ProducesResponseType<AdminProduct>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminProduct>> Get(int productId, CancellationToken cancellationToken) =>
        this.Respond(await products.GetAsync(productId, cancellationToken));

    [HttpPost(Name = "adminCreateProduct")]
    [ProducesResponseType<AdminProduct>(StatusCodes.Status201Created)]
    public async Task<ActionResult<AdminProduct>> Create(ProductInput input, CancellationToken cancellationToken) =>
        this.RespondCreated(await products.CreateAsync(input, cancellationToken));

    [HttpPut("{productId:int}", Name = "adminUpdateProduct")]
    [ProducesResponseType<AdminProduct>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminProduct>> Update(int productId, ProductInput input, CancellationToken cancellationToken) =>
        this.Respond(await products.UpdateAsync(productId, input, cancellationToken));

    [HttpPost("{productId:int}/status", Name = "adminSetProductStatus")]
    [ProducesResponseType<AdminProduct>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminProduct>> SetStatus(
        int productId, ProductStatusRequest request, CancellationToken cancellationToken) =>
        this.Respond(await products.SetStatusAsync(productId, request, cancellationToken));

    [HttpPut("{productId:int}/options", Name = "adminSetOptions")]
    [ProducesResponseType<AdminProduct>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminProduct>> SetOptions(int productId, OptionsInput input, CancellationToken cancellationToken) =>
        this.Respond(await variants.SetOptionsAsync(productId, input, cancellationToken));

    [HttpPost("{productId:int}/variants", Name = "adminCreateVariant")]
    [ProducesResponseType<AdminVariant>(StatusCodes.Status201Created)]
    public async Task<ActionResult<AdminVariant>> CreateVariant(
        int productId, VariantCreate input, CancellationToken cancellationToken) =>
        this.RespondCreated(await variants.CreateAsync(productId, input, cancellationToken));

    [HttpPut("{productId:int}/variants/{variantId:int}", Name = "adminUpdateVariant")]
    [ProducesResponseType<AdminVariant>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminVariant>> UpdateVariant(
        int productId, int variantId, VariantUpdate input, CancellationToken cancellationToken) =>
        this.Respond(await variants.UpdateAsync(productId, variantId, input, cancellationToken));
}
