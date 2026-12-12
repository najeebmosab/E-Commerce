using ECommerce.Application.Common;
using ECommerce.Api.Authentication;
using ECommerce.Api.Errors;
using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
[AllowAnonymous]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class AuthController(IAccountService accounts, AccessTokenIssuer tokens) : ControllerBase
{
    /// <summary>Create a Customer account and sign in.</summary>
    [HttpPost("register", Name = "register")]
    [RequireCsrf]
    [EndpointRateLimit(RateLimitPolicies.Register)]
    [ProducesResponseType<AuthResult>(StatusCodes.Status201Created)]
    public async Task<ActionResult<AuthResult>> Register(RegisterRequest request, CancellationToken cancellationToken) =>
        SignedIn(await accounts.RegisterAsync(request, UserAgent, cancellationToken), StatusCodes.Status201Created);

    /// <summary>Sign in (administrators and customers); sets the refresh cookie.</summary>
    [HttpPost("login", Name = "login")]
    [RequireCsrf]
    [EndpointRateLimit(RateLimitPolicies.Login)]
    [ProducesResponseType<AuthResult>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthResult>> Login(LoginRequest request, CancellationToken cancellationToken) =>
        SignedIn(await accounts.LoginAsync(request, UserAgent, cancellationToken), StatusCodes.Status200OK);

    /// <summary>Rotate the refresh token and get a new access token.</summary>
    [HttpPost("refresh", Name = "refreshSession")]
    [RequireCsrf]
    [EndpointRateLimit(RateLimitPolicies.Refresh)]
    [ProducesResponseType<AuthResult>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthResult>> Refresh(CancellationToken cancellationToken)
    {
        var result = await accounts.RefreshAsync(RefreshCookie.Read(Request), cancellationToken);
        if (result.Failure?.Error == AppError.SessionExpired)
        {
            RefreshCookie.Clear(Response);
        }

        return SignedIn(result, StatusCodes.Status200OK);
    }

    /// <summary>Revoke this session and clear the cookie. Succeeds even if already signed out.</summary>
    [HttpPost("logout", Name = "logout")]
    [RequireCsrf]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        await accounts.LogoutAsync(RefreshCookie.Read(Request), cancellationToken);
        RefreshCookie.Clear(Response);
        return NoContent();
    }

    /// <summary>E-mail a reset link if the account exists. The answer is the same either way.</summary>
    [HttpPost("forgot-password", Name = "forgotPassword")]
    [EndpointRateLimit(RateLimitPolicies.ForgotPassword)]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    public IActionResult ForgotPassword(ForgotPasswordRequest request)
    {
        accounts.RequestPasswordReset(request);
        return Accepted();
    }

    /// <summary>Set a new password with the e-mailed token; ends all sessions.</summary>
    [HttpPost("reset-password", Name = "resetPassword")]
    [EndpointRateLimit(RateLimitPolicies.ResetPassword)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        var result = await accounts.ResetPasswordAsync(request, cancellationToken);
        return result.Failure is { } failure ? ApiErrors.Result(HttpContext, failure) : NoContent();
    }

    private string? UserAgent => Request.Headers.UserAgent.ToString() is { Length: > 0 } value ? value : null;

    private ActionResult<AuthResult> SignedIn(Result<SessionGrant> result, int status)
    {
        if (result.Failure is { } failure)
        {
            return ApiErrors.Result(HttpContext, failure);
        }

        var grant = result.Value!;
        RefreshCookie.Set(Response, grant.RefreshToken, grant.RefreshExpiresAtUtc);
        return StatusCode(status, tokens.Issue(grant));
    }
}
