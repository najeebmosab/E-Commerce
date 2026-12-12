using ECommerce.Application.Common;
using ECommerce.Api.Errors;
using ECommerce.Api.Middleware;
using ECommerce.Application.Abstractions;
using ECommerce.Application.Features.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

/// <summary>The caller's own account. The user id always comes from the token, never from the request.</summary>
[ApiController]
[Route("api/v1/me")]
[Authorize]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class MeController(IAccountService accounts, ICurrentUser caller) : ControllerBase
{
    [HttpGet(Name = "getMe")]
    [ProducesResponseType<Me>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Me>> Get(CancellationToken cancellationToken) =>
        await accounts.GetAsync(caller.UserId, cancellationToken) is { } me ? me : NotFound();

    /// <summary>Change name, phone and language. E-mail and role cannot be changed.</summary>
    [HttpPut(Name = "updateMe")]
    [ProducesResponseType<Me>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Me>> Update(UpdateMeRequest request, CancellationToken cancellationToken) =>
        await accounts.UpdateAsync(caller.UserId, request, cancellationToken) is { } me ? me : NotFound();

    /// <summary>Change the password; ends the other sessions.</summary>
    [HttpPost("password", Name = "changePassword")]
    [EndpointRateLimit(RateLimitPolicies.ChangePassword)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request, CancellationToken cancellationToken)
    {
        var result = await accounts.ChangePasswordAsync(caller.UserId, caller.SessionId, request, cancellationToken);
        return result.Failure is { } failure ? ApiErrors.Result(HttpContext, failure) : NoContent();
    }
}
