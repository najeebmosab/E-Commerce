using ECommerce.Api.Authentication;
using ECommerce.Application.Features.Customers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

/// <summary>The signed-in customer's address book.</summary>
[ApiController]
[Route("api/v1/me/addresses")]
[Authorize(Policy = Policies.Customer)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class MeAddressesController(IAddressService addresses) : ControllerBase
{
    [HttpGet(Name = "listAddresses")]
    [ProducesResponseType<AddressList>(StatusCodes.Status200OK)]
    public async Task<AddressList> List(CancellationToken cancellationToken) =>
        await addresses.ListAsync(cancellationToken);

    /// <summary>Add an address (at most 10).</summary>
    [HttpPost(Name = "createAddress")]
    [ProducesResponseType<Address>(StatusCodes.Status201Created)]
    public async Task<ActionResult<Address>> Create(AddressInput input, CancellationToken cancellationToken) =>
        this.RespondCreated(await addresses.CreateAsync(input, cancellationToken));

    [HttpPut("{addressId:int}", Name = "updateAddress")]
    [ProducesResponseType<Address>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Address>> Update(
        int addressId, AddressInput input, CancellationToken cancellationToken) =>
        this.Respond(await addresses.UpdateAsync(addressId, input, cancellationToken));

    [HttpDelete("{addressId:int}", Name = "deleteAddress")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int addressId, CancellationToken cancellationToken) =>
        this.RespondEmpty(await addresses.DeleteAsync(addressId, cancellationToken));

    [HttpPut("{addressId:int}/default", Name = "setDefaultAddress")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> SetDefault(int addressId, CancellationToken cancellationToken) =>
        this.RespondEmpty(await addresses.SetDefaultAsync(addressId, cancellationToken));
}
