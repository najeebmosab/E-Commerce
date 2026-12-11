using ECommerce.Application.Features.Health;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[ApiController]
[Route("api/v1/health")]
[AllowAnonymous]
public sealed class HealthController(GetHealthHandler handler) : ControllerBase
{
    /// <summary>Liveness and database reachability. No details.</summary>
    [HttpGet(Name = "getHealth")]
    [ProducesResponseType<HealthResponse>(StatusCodes.Status200OK, "application/json")]
    [ProducesResponseType<HealthResponse>(StatusCodes.Status503ServiceUnavailable, "application/json")]
    public async Task<ActionResult<HealthResponse>> Get(CancellationToken cancellationToken)
    {
        var health = await handler.Handle(cancellationToken);
        Response.Headers.CacheControl = "no-store";
        return health.Status == HealthState.Healthy ? health : StatusCode(StatusCodes.Status503ServiceUnavailable, health);
    }
}
