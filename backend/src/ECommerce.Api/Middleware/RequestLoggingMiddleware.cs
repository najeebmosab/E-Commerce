using System.Diagnostics;
using ECommerce.Api.Authentication;

namespace ECommerce.Api.Middleware;

/// <summary>
/// One structured entry per request, with the user's id when signed in. Query strings, headers, cookies
/// and bodies are never logged: they can carry tokens and personal data.
/// </summary>
public sealed partial class RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var started = Stopwatch.GetTimestamp();
        try
        {
            await next(context);
        }
        finally
        {
            LogRequest(
                context.Request.Method,
                context.Request.Path.Value ?? "/",
                context.Response.StatusCode,
                (long)Stopwatch.GetElapsedTime(started).TotalMilliseconds,
                context.User.FindFirst(ClaimNames.UserId)?.Value ?? "anonymous");
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "HTTP {Method} {Path} responded {StatusCode} in {ElapsedMs} ms (user {UserId})")]
    private partial void LogRequest(string method, string path, int statusCode, long elapsedMs, string userId);
}
