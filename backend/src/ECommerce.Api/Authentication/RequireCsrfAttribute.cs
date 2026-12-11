using ECommerce.Api.Errors;
using ECommerce.Infrastructure.Identity;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;

namespace ECommerce.Api.Authentication;

/// <summary>
/// For the endpoints that set or use the refresh cookie. A foreign site cannot add a custom header, and
/// an Origin that is present must be our own. The cookie is also SameSite=Strict.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class RequireCsrfAttribute : Attribute, IAsyncResourceFilter
{
    public const string HeaderName = "X-CSRF";

    public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
    {
        var request = context.HttpContext.Request;
        var origin = request.Headers.Origin.ToString();
        if (request.Headers[HeaderName] != "1" || (origin.Length > 0 && !IsOwnOrigin(origin, context.HttpContext)))
        {
            context.Result = ApiErrors.Result(context.HttpContext, StatusCodes.Status403Forbidden, ErrorCodes.CsrfRejected);
            return;
        }

        await next();
    }

    private static bool IsOwnOrigin(string origin, HttpContext context)
    {
        var configured = context.RequestServices.GetRequiredService<IOptions<AccountOptions>>().Value.PublicBaseUrl;
        return string.Equals(origin, $"{context.Request.Scheme}://{context.Request.Host}", StringComparison.OrdinalIgnoreCase)
            || string.Equals(origin, new Uri(configured).GetLeftPart(UriPartial.Authority), StringComparison.OrdinalIgnoreCase);
    }
}
