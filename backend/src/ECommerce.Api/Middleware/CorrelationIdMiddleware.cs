using System.Diagnostics;
using System.Text.RegularExpressions;

namespace ECommerce.Api.Middleware;

/// <summary>Accepts a safe X-Correlation-Id or creates one; echoes it and adds it to every log entry.</summary>
public sealed partial class CorrelationIdMiddleware(RequestDelegate next, ILogger<CorrelationIdMiddleware> logger)
{
    public const string HeaderName = "X-Correlation-Id";
    private const string ItemKey = "CorrelationId";

    public async Task InvokeAsync(HttpContext context)
    {
        var supplied = context.Request.Headers[HeaderName].ToString();
        // Restricting the characters stops log injection.
        var id = SafeId().IsMatch(supplied) ? supplied : ActivityTraceId.CreateRandom().ToHexString();
        context.Items[ItemKey] = id;
        context.Response.OnStarting(() =>
        {
            context.Response.Headers[HeaderName] = id;
            return Task.CompletedTask;
        });

        using (logger.BeginScope(new Dictionary<string, object> { [ItemKey] = id }))
        {
            await next(context);
        }
    }

    public static string Get(HttpContext context) => context.Items[ItemKey] as string ?? context.TraceIdentifier;

    [GeneratedRegex(@"^[A-Za-z0-9\-_.]{8,64}\z")]
    private static partial Regex SafeId();
}
