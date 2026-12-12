using ECommerce.Application.Features.Catalog;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/brands")]
public sealed class AdminBrandsController(IBrandService brands) : AdminControllerBase
{
    [HttpGet(Name = "adminListBrands")]
    [ProducesResponseType<AdminBrandList>(StatusCodes.Status200OK)]
    public async Task<AdminBrandList> List(CancellationToken cancellationToken) =>
        await brands.GetAllAsync(cancellationToken);

    [HttpPost(Name = "adminCreateBrand")]
    [ProducesResponseType<AdminBrand>(StatusCodes.Status201Created)]
    public async Task<ActionResult<AdminBrand>> Create(BrandInput input, CancellationToken cancellationToken) =>
        this.RespondCreated(await brands.CreateAsync(input, cancellationToken));

    [HttpPut("{brandId:int}", Name = "adminUpdateBrand")]
    [ProducesResponseType<AdminBrand>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminBrand>> Update(int brandId, BrandInput input, CancellationToken cancellationToken) =>
        this.Respond(await brands.UpdateAsync(brandId, input, cancellationToken));

    [HttpDelete("{brandId:int}", Name = "adminDeleteBrand")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int brandId, CancellationToken cancellationToken) =>
        this.RespondEmpty(await brands.DeleteAsync(brandId, cancellationToken));
}
