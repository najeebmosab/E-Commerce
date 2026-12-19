using ECommerce.Application.Features.Administration;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/settings")]
public sealed class AdminSettingsController(IStoreSettingsService settings) : AdminControllerBase
{
    [HttpGet(Name = "adminGetSettings")]
    [ProducesResponseType<StoreSettingsView>(StatusCodes.Status200OK)]
    public async Task<StoreSettingsView> Get(CancellationToken cancellationToken) =>
        await settings.GetAsync(cancellationToken);

    [HttpPut(Name = "adminUpdateSettings")]
    [ProducesResponseType<StoreSettingsView>(StatusCodes.Status200OK)]
    public async Task<ActionResult<StoreSettingsView>> Update(StoreSettingsInput input, CancellationToken cancellationToken) =>
        this.Respond(await settings.UpdateAsync(input, cancellationToken));
}
