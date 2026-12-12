using ECommerce.Api.Errors;
using ECommerce.Application.Features.Catalog;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace ECommerce.Api.Controllers;

/// <summary>The multipart request of an image upload.</summary>
public sealed class ImageForm
{
    public IFormFile? File { get; init; }
    public string? AltEn { get; init; }
    public string? AltAr { get; init; }
    public string? AltHe { get; init; }
    public int? OptionValueId { get; init; }
}

/// <summary>
/// Sets the upload's own size limit, which the JSON limit of the rest of the API does not allow, and
/// answers an oversized request as such. It runs after authorization and before the form is bound, so
/// nobody but an administrator can make the server buffer anything.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class ImageUploadLimitAttribute : Attribute, IAsyncResourceFilter
{
    // The file, plus room for the other fields and the multipart framing.
    private const int MaxRequestBytes = ImageLimits.MaxFileBytes + 64 * 1024;

    public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
    {
        var http = context.HttpContext;
        if (http.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } limit)
        {
            limit.MaxRequestBodySize = MaxRequestBytes;
        }

        IActionResult TooLarge() =>
            ApiErrors.Result(http, StatusCodes.Status413PayloadTooLarge, ErrorCodes.FileTooLarge);

        if (http.Request.ContentLength > MaxRequestBytes)
        {
            context.Result = TooLarge();
            return;
        }

        if (!http.Request.HasFormContentType)
        {
            context.Result = ApiErrors.Result(http, StatusCodes.Status415UnsupportedMediaType, ErrorCodes.UnsupportedMediaType);
            return;
        }

        try
        {
            http.Features.Set<IFormFeature>(new FormFeature(http.Request, new FormOptions
            {
                MultipartBodyLengthLimit = MaxRequestBytes,
                BufferBodyLengthLimit = MaxRequestBytes,
                ValueCountLimit = 10,
                ValueLengthLimit = 1024,
            }));
            await http.Request.ReadFormAsync(http.RequestAborted);
        }
        catch (BadHttpRequestException exception) when (exception.StatusCode == StatusCodes.Status413PayloadTooLarge)
        {
            context.Result = TooLarge();
            return;
        }
        catch (InvalidDataException)
        {
            // A form that breaks the limits or is not well formed.
            context.Result = ApiErrors.Result(http, StatusCodes.Status400BadRequest, ErrorCodes.ValidationFailed);
            return;
        }

        await next();
    }
}
