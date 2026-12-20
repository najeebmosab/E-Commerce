using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Errors;

/// <summary>Logs the exception and returns a response that discloses nothing about it.</summary>
public sealed partial class GlobalExceptionHandler(IProblemDetailsService problems, ILogger<GlobalExceptionHandler> logger)
    : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        // The client went away (closed the page, gave up waiting): nobody reads an answer, and a cancelled command is not a
        // server fault. It is not logged as an error and not counted as a 500.
        if (httpContext.RequestAborted.IsCancellationRequested && exception is OperationCanceledException && !httpContext.Response.HasStarted)
        {
            LogAborted();
            httpContext.Response.StatusCode = ClientClosedRequest;
            return true;
        }

        // Kestrel reports malformed or oversized requests as BadHttpRequestException with the right status.
        var status = exception is BadHttpRequestException badRequest
            ? badRequest.StatusCode
            : StatusCodes.Status500InternalServerError;

        if (status >= StatusCodes.Status500InternalServerError)
        {
            LogUnhandled(exception);
        }

        httpContext.Response.StatusCode = status;
        return await problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = new ProblemDetails
            {
                Status = status,
                Title = status >= StatusCodes.Status500InternalServerError ? "An unexpected error occurred." : "The request was refused.",
            },
        });
    }

    /// <summary>The status that proxies and servers record for a request the client abandoned (it is never sent).</summary>
    public const int ClientClosedRequest = 499;

    [LoggerMessage(Level = LogLevel.Debug, Message = "The client closed the request before it finished")]
    private partial void LogAborted();

    [LoggerMessage(Level = LogLevel.Error, Message = "Unhandled exception")]
    private partial void LogUnhandled(Exception exception);
}
