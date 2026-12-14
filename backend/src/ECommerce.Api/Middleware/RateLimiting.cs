using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Middleware;

/// <summary>
/// A general per-address limit, and a larger one of their own for pictures, which a page asks for by the dozen
/// (DEC-071). Stricter per-endpoint policies (sign-in, recovery) are added with those endpoints.
/// </summary>
public static class RateLimiting
{
    public const string PermitsKey = "RateLimiting:PermitsPerMinute";
    private const int DefaultPermitsPerMinute = 300;
    public const string MediaPermitsKey = "RateLimiting:MediaPermitsPerMinute";
    private const int DefaultMediaPermitsPerMinute = 1200;

    public static IServiceCollection AddApiRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddRateLimiter(options =>
        {
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
            {
                if (context.Request.Path.StartsWithSegments("/health"))
                {
                    return RateLimitPartition.GetNoLimiter("probes");
                }

                var address = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                // Only reading a picture. Everything else on that path counts against the general limit.
                var media = HttpMethods.IsGet(context.Request.Method)
                    && context.Request.Path.StartsWithSegments("/api/v1/media");
                var permits = media
                    ? configuration.GetValue(MediaPermitsKey, DefaultMediaPermitsPerMinute)
                    : configuration.GetValue(PermitsKey, DefaultPermitsPerMinute);
                return RateLimitPartition.GetFixedWindowLimiter(
                    media ? "media|" + address : address,
                    _ => new FixedWindowRateLimiterOptions { PermitLimit = permits, Window = TimeSpan.FromMinutes(1) });
            });

            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, _) =>
            {
                var retryAfter = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var wait) ? wait : TimeSpan.FromMinutes(1);
                context.HttpContext.Response.Headers.RetryAfter =
                    ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
                await context.HttpContext.RequestServices.GetRequiredService<IProblemDetailsService>().TryWriteAsync(
                    new ProblemDetailsContext
                    {
                        HttpContext = context.HttpContext,
                        ProblemDetails = new ProblemDetails { Status = StatusCodes.Status429TooManyRequests, Title = "Too many requests." },
                    });
            };
        });
        return services;
    }
}
