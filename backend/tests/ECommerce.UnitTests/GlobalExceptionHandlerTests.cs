using ECommerce.Api.Errors;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace ECommerce.UnitTests;

public class GlobalExceptionHandlerTests
{
    private sealed class Problems : Microsoft.AspNetCore.Http.IProblemDetailsService
    {
        public int Written { get; private set; }

        public ValueTask WriteAsync(ProblemDetailsContext context)
        {
            Written++;
            return ValueTask.CompletedTask;
        }

        public ValueTask<bool> TryWriteAsync(ProblemDetailsContext context)
        {
            Written++;
            return ValueTask.FromResult(true);
        }
    }

    private sealed class Capture : ILogger<GlobalExceptionHandler>
    {
        public List<LogLevel> Levels { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Levels.Add(logLevel);
    }

    [Fact]
    public async Task A_request_the_client_abandoned_is_not_a_server_error()
    {
        using var cancelled = new CancellationTokenSource();
        var context = new DefaultHttpContext { RequestAborted = cancelled.Token };
        await cancelled.CancelAsync();
        var problems = new Problems();
        var log = new Capture();

        var handled = await new GlobalExceptionHandler(problems, log).TryHandleAsync(context, new OperationCanceledException(), CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(GlobalExceptionHandler.ClientClosedRequest, context.Response.StatusCode);
        Assert.Equal(0, problems.Written);
        Assert.DoesNotContain(LogLevel.Error, log.Levels);
    }

    [Fact]
    public async Task A_real_failure_is_still_a_logged_500()
    {
        var context = new DefaultHttpContext();
        var problems = new Problems();
        var log = new Capture();

        var handled = await new GlobalExceptionHandler(problems, log).TryHandleAsync(context, new InvalidOperationException("boom"), CancellationToken.None);

        Assert.True(handled);
        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        Assert.Contains(LogLevel.Error, log.Levels);
    }

    [Fact]
    public async Task A_real_fault_that_follows_a_disconnect_is_still_a_logged_500()
    {
        using var cancelled = new CancellationTokenSource();
        var context = new DefaultHttpContext { RequestAborted = cancelled.Token };
        await cancelled.CancelAsync();
        var log = new Capture();

        await new GlobalExceptionHandler(new Problems(), log).TryHandleAsync(context, new InvalidOperationException("bug"), CancellationToken.None);

        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        Assert.Contains(LogLevel.Error, log.Levels);
    }
}
