using ECommerce.Application.Features.Catalog;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/categories")]
public sealed class AdminCategoriesController(ICategoryService categories) : AdminControllerBase
{
    [HttpGet(Name = "adminListCategories")]
    [ProducesResponseType<AdminCategoryList>(StatusCodes.Status200OK)]
    public async Task<AdminCategoryList> List(CancellationToken cancellationToken) =>
        await categories.GetAllAsync(cancellationToken);

    [HttpPost(Name = "adminCreateCategory")]
    [ProducesResponseType<AdminCategory>(StatusCodes.Status201Created)]
    public async Task<ActionResult<AdminCategory>> Create(CategoryInput input, CancellationToken cancellationToken) =>
        this.RespondCreated(await categories.CreateAsync(input, cancellationToken));

    [HttpPut("{categoryId:int}", Name = "adminUpdateCategory")]
    [ProducesResponseType<AdminCategory>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminCategory>> Update(int categoryId, CategoryInput input, CancellationToken cancellationToken) =>
        this.Respond(await categories.UpdateAsync(categoryId, input, cancellationToken));

    [HttpDelete("{categoryId:int}", Name = "adminDeleteCategory")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(int categoryId, CancellationToken cancellationToken) =>
        this.RespondEmpty(await categories.DeleteAsync(categoryId, cancellationToken));
}
