using ECommerce.Application.Features.Administration;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/customers")]
public sealed class AdminCustomersController(ICustomerAdminService customers) : AdminControllerBase
{
    [HttpGet(Name = "adminListCustomers")]
    [ProducesResponseType<AdminCustomerPage>(StatusCodes.Status200OK)]
    public async Task<AdminCustomerPage> List([FromQuery] CustomerQuery query, CancellationToken cancellationToken) =>
        await customers.ListAsync(query, cancellationToken);

    [HttpGet("{customerId:guid}", Name = "adminGetCustomer")]
    [ProducesResponseType<AdminCustomer>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminCustomer>> Get(Guid customerId, CancellationToken cancellationToken) =>
        this.Respond(await customers.GetAsync(customerId, cancellationToken));

    [HttpPost("{customerId:guid}/deactivate", Name = "adminDeactivateCustomer")]
    [ProducesResponseType<AdminCustomer>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminCustomer>> Deactivate(Guid customerId, CancellationToken cancellationToken) =>
        this.Respond(await customers.DeactivateAsync(customerId, cancellationToken));

    [HttpPost("{customerId:guid}/reactivate", Name = "adminReactivateCustomer")]
    [ProducesResponseType<AdminCustomer>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminCustomer>> Reactivate(Guid customerId, CancellationToken cancellationToken) =>
        this.Respond(await customers.ReactivateAsync(customerId, cancellationToken));
}
