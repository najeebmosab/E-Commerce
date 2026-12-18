using System.Collections.Concurrent;
using System.Globalization;
using System.Threading.RateLimiting;
using ECommerce.Api.Authentication;
using ECommerce.Api.Errors;
using ECommerce.Application.Features.Auth;
using Microsoft.AspNetCore.Mvc.Filters;

namespace ECommerce.Api.Middleware;

/// <summary>The stricter limits of docs/api/API_ENDPOINTS.md, on top of the general one.</summary>
public static class RateLimitPolicies
{
    public const string Register = "register";
    public const string Login = "login";
    public const string Refresh = "refresh";
    public const string ForgotPassword = "forgot-password";
    public const string ResetPassword = "reset-password";
    public const string ChangePassword = "change-password";
    public const string Upload = "upload";
    public const string CartPreview = "cart-preview";
    public const string Quote = "quote";
    public const string PlaceOrder = "place-order";
    public const string PaymentAttempt = "payment-attempt";
    public const string PaymentSimulate = "payment-simulate";
    public const string PaymentWebhook = "payment-webhook";

    internal static (int Permits, TimeSpan Window) Default(string policy) => policy switch
    {
        Register => (5, TimeSpan.FromHours(1)),
        Login => (5, TimeSpan.FromMinutes(1)),
        Refresh => (30, TimeSpan.FromMinutes(1)),
        ForgotPassword or ResetPassword or ChangePassword => (3, TimeSpan.FromMinutes(15)),
        Upload => (20, TimeSpan.FromMinutes(1)),
        CartPreview => (60, TimeSpan.FromMinutes(1)),
        Quote => (20, TimeSpan.FromMinutes(1)),
        PlaceOrder => (10, TimeSpan.FromMinutes(1)),
        PaymentAttempt => (10, TimeSpan.FromMinutes(1)),
        PaymentSimulate => (10, TimeSpan.FromMinutes(1)),
        PaymentWebhook => (120, TimeSpan.FromMinutes(1)),
        _ => throw new ArgumentOutOfRangeException(nameof(policy), policy, "Unknown rate limit policy."),
    };
}

/// <summary>In memory: one application instance is assumed.</summary>
public sealed class EndpointRateLimiters(IConfiguration configuration) : IDisposable
{
    private readonly ConcurrentDictionary<string, PartitionedRateLimiter<string>> _limiters = new();

    public RateLimitLease Acquire(string policy, string key) => _limiters.GetOrAdd(policy, Create).AttemptAcquire(key);

    private PartitionedRateLimiter<string> Create(string policy)
    {
        var (permits, window) = RateLimitPolicies.Default(policy);
        permits = configuration.GetValue($"RateLimiting:Policies:{policy}", permits);
        return PartitionedRateLimiter.Create<string, string>(key => RateLimitPartition.GetFixedWindowLimiter(
            key, _ => new FixedWindowRateLimiterOptions { PermitLimit = permits, Window = window }));
    }

    public void Dispose()
    {
        foreach (var limiter in _limiters.Values)
        {
            limiter.Dispose();
        }
    }
}

/// <summary>
/// An action filter rather than middleware, because sign-in and recovery are counted per address
/// <em>and</em> submitted e-mail, which is known only after the body is read.
/// </summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class EndpointRateLimitAttribute(string policy) : Attribute, IAsyncActionFilter
{
    public string Policy { get; } = policy;

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var http = context.HttpContext;
        var key = http.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var email = context.ActionArguments.Values.Select(argument => argument switch
        {
            LoginRequest r => r.Email,
            ForgotPasswordRequest r => r.Email,
            ResetPasswordRequest r => r.Email,
            _ => null,
        }).FirstOrDefault(value => value is not null);
        if (email is not null)
        {
            key += "|" + email.Trim().ToUpperInvariant();
        }
        else if (Policy is RateLimitPolicies.ChangePassword or RateLimitPolicies.Upload or RateLimitPolicies.Quote
            or RateLimitPolicies.PlaceOrder or RateLimitPolicies.PaymentAttempt or RateLimitPolicies.PaymentSimulate)
        {
            key += "|" + http.User.FindFirst(ClaimNames.UserId)?.Value;
        }

        using var lease = http.RequestServices.GetRequiredService<EndpointRateLimiters>().Acquire(Policy, key);
        if (!lease.IsAcquired)
        {
            var wait = lease.TryGetMetadata(MetadataName.RetryAfter, out var retry) ? retry : TimeSpan.FromMinutes(1);
            http.Response.Headers.RetryAfter = ((int)Math.Ceiling(wait.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
            context.Result = ApiErrors.Result(http, StatusCodes.Status429TooManyRequests, ErrorCodes.RateLimited);
            return;
        }

        await next();
    }
}
