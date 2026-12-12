using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;

namespace ECommerce.Application.Features.Catalog;

public sealed class CategoryInput
{
    [Required(ErrorMessage = "required")]
    public LocalizedText? Name { get; init; }

    /// <summary>Null for a main category.</summary>
    public int? ParentId { get; init; }

    /// <summary>Null puts a new category last, and leaves an existing one where it is.</summary>
    [Range(0, 100_000, ErrorMessage = "out_of_range")]
    public int? SortOrder { get; init; }

    /// <summary>Required when changing an existing category.</summary>
    public string? RowVersion { get; init; }
}

public sealed record AdminCategory(
    int Id, int? ParentId, LocalizedText Name, int SortOrder, int ProductCount, int ChildCount, string RowVersion);

public sealed record AdminCategoryList(IReadOnlyList<AdminCategory> Items);

public sealed record Category(
    int Id, string Slug, string Name, int ProductCount, string? ImageUrl, IReadOnlyList<Category> Children);

public sealed record CategoryList(IReadOnlyList<Category> Items);

public interface ICategoryService
{
    Task<CategoryList> GetTreeAsync(string language, CancellationToken cancellationToken);
    Task<AdminCategoryList> GetAllAsync(CancellationToken cancellationToken);
    Task<Result<AdminCategory>> CreateAsync(CategoryInput input, CancellationToken cancellationToken);
    Task<Result<AdminCategory>> UpdateAsync(int id, CategoryInput input, CancellationToken cancellationToken);
    Task<Result<Done>> DeleteAsync(int id, CancellationToken cancellationToken);
}
