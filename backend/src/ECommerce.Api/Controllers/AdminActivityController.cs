using ECommerce.Application.Features.Administration;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

/// <summary>Read-only by design: the log has no route that changes or removes an entry.</summary>
[Route("api/v1/admin/activity-log")]
public sealed class AdminActivityController(IActivityLogService activity) : AdminControllerBase
{
    [HttpGet(Name = "adminListActivity")]
    [ProducesResponseType<ActivityPage>(StatusCodes.Status200OK)]
    public async Task<ActivityPage> List([FromQuery] ActivityQuery query, CancellationToken cancellationToken) =>
        await activity.ListAsync(query, cancellationToken);
}
