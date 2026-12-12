using System.Data;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Brand = ECommerce.Domain.Catalog.Brand;

namespace ECommerce.Infrastructure.Catalog;

public sealed class BrandService(AppDbContext db, TimeProvider time) : IBrandService
{
    private const string UniqueName = "UQ_Brands_Name";

    public async Task<BrandList> GetPublishedAsync(CancellationToken cancellationToken) =>
        new(await db.Brands.AsNoTracking()
            .Where(b => db.Products.Any(p => p.BrandId == b.Id && p.Status == ProductStatus.Published))
            .OrderBy(b => b.Name)
            .Select(b => new ECommerce.Application.Features.Catalog.Brand(b.Id, b.Name))
            .ToListAsync(cancellationToken));

    public async Task<AdminBrandList> GetAllAsync(CancellationToken cancellationToken)
    {
        var brands = await db.Brands.AsNoTracking().OrderBy(b => b.Name)
            .Select(b => new { Brand = b, Products = db.Products.Count(p => p.BrandId == b.Id) })
            .ToListAsync(cancellationToken);
        return new AdminBrandList(brands.Select(b => ToAdmin(b.Brand, b.Products)).ToList());
    }

    public Task<Result<AdminBrand>> CreateAsync(BrandInput input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminBrand>(async () =>
        {
            var brand = new Brand { Name = input.Name!.Trim(), CreatedAtUtc = time.GetUtcNow().UtcDateTime };
            db.Brands.Add(brand);
            return await SaveAsync(brand, 0, cancellationToken);
        }, cancellationToken);

    public Task<Result<AdminBrand>> UpdateAsync(int id, BrandInput input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminBrand>(async () =>
        {
            var brand = await db.Brands.SingleOrDefaultAsync(b => b.Id == id, cancellationToken);
            if (brand is null)
            {
                return AppError.NotFound;
            }

            var problems = new List<FieldProblem>();
            if (!CatalogSupport.ExpectVersion(db, brand, input.RowVersion, problems))
            {
                return CatalogSupport.Invalid(problems);
            }

            brand.Name = input.Name!.Trim();
            db.Entry(brand).Property(b => b.Name).IsModified = true;
            var products = await db.Products.CountAsync(p => p.BrandId == id, cancellationToken);
            return await SaveAsync(brand, products, cancellationToken);
        }, cancellationToken);

    public Task<Result<Done>> DeleteAsync(int id, CancellationToken cancellationToken) =>
        db.InTransactionAsync<Done>(async () =>
        {
            var brand = await db.Brands.SingleOrDefaultAsync(b => b.Id == id, cancellationToken);
            if (brand is null)
            {
                return AppError.NotFound;
            }

            if (await db.Products.AnyAsync(p => p.BrandId == id, cancellationToken))
            {
                return AppError.InUse;
            }

            db.Brands.Remove(brand);
            await db.SaveChangesAsync(cancellationToken);
            return default(Done);
        }, cancellationToken, IsolationLevel.Serializable);

    private async Task<Result<AdminBrand>> SaveAsync(Brand brand, int products, CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (CatalogSupport.Violates(exception, UniqueName))
        {
            return AppError.DuplicateName;
        }

        return ToAdmin(brand, products);
    }

    private static AdminBrand ToAdmin(Brand brand, int products) =>
        new(brand.Id, brand.Name, products, CatalogSupport.Version(brand.RowVersion));
}
