using ECommerce.Api.Errors;
using ECommerce.Api.Middleware;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/products")]
public sealed class AdminProductsController(IProductService products, IVariantService variants, IImageService images) : AdminControllerBase
{
    [HttpGet(Name = "adminListProducts")]
    [ProducesResponseType<AdminProductPage>(StatusCodes.Status200OK)]
    public async Task<AdminProductPage> List([FromQuery] AdminProductQuery query, CancellationToken cancellationToken) =>
        await products.SearchAsync(query, RequestLanguage.Of(Request), cancellationToken);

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

    [HttpPost("{productId:int}/images", Name = "adminUploadImage")]
    [ImageUploadLimit]
    [EndpointRateLimit(RateLimitPolicies.Upload)]
    [Consumes("multipart/form-data")]
    [ProducesResponseType<AdminImage>(StatusCodes.Status201Created)]
    public async Task<ActionResult<AdminImage>> UploadImage(
        int productId, [FromForm] ImageForm form, CancellationToken cancellationToken)
    {
        if (form.File is not { Length: > 0 } file)
        {
            return ApiErrors.Result(HttpContext, new Failure(AppError.ValidationFailed, [new FieldProblem("file", "required")]));
        }

        if (file.Length > ImageLimits.MaxFileBytes)
        {
            return ApiErrors.Result(HttpContext, StatusCodes.Status413PayloadTooLarge, ErrorCodes.FileTooLarge);
        }

        var content = new byte[file.Length];
        await using (var stream = file.OpenReadStream())
        {
            await stream.ReadExactlyAsync(content, cancellationToken);
        }

        var image = new NewImage(
            new UploadedFile(file.FileName, file.ContentType, content),
            new LocalizedText { En = form.AltEn, Ar = form.AltAr, He = form.AltHe },
            form.OptionValueId);
        return this.RespondCreated(await images.UploadAsync(productId, image, cancellationToken));
    }

    [HttpPut("{productId:int}/images/{imageId:int}", Name = "adminUpdateImage")]
    [ProducesResponseType<AdminImage>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminImage>> UpdateImage(
        int productId, int imageId, ImageUpdate input, CancellationToken cancellationToken) =>
        this.Respond(await images.UpdateAsync(productId, imageId, input, cancellationToken));

    [HttpDelete("{productId:int}/images/{imageId:int}", Name = "adminDeleteImage")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteImage(int productId, int imageId, CancellationToken cancellationToken) =>
        this.RespondEmpty(await images.DeleteAsync(productId, imageId, cancellationToken));
}
