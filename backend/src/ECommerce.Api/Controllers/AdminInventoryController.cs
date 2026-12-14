using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Inventory;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/inventory")]
public sealed class AdminInventoryController(IInventoryService inventory) : AdminControllerBase
{
    [HttpGet(Name = "adminListInventory")]
    [ProducesResponseType<InventoryPage>(StatusCodes.Status200OK)]
    public async Task<InventoryPage> List([FromQuery] InventoryQuery query, CancellationToken cancellationToken) =>
        await inventory.SearchAsync(query, RequestLanguage.Of(Request), cancellationToken);

    [HttpPost("{variantId:int}/adjustments", Name = "adminAdjustStock")]
    [ProducesResponseType<Movement>(StatusCodes.Status201Created)]
    public async Task<ActionResult<Movement>> Adjust(
        int variantId, AdjustmentRequest request, CancellationToken cancellationToken) =>
        this.RespondCreated(await inventory.AdjustAsync(variantId, request, cancellationToken));

    [HttpGet("{variantId:int}/movements", Name = "adminListMovements")]
    [ProducesResponseType<MovementPage>(StatusCodes.Status200OK)]
    public async Task<ActionResult<MovementPage>> Movements(
        int variantId, [FromQuery] MovementQuery query, CancellationToken cancellationToken) =>
        this.Respond(await inventory.ListMovementsAsync(variantId, query, cancellationToken));
}
