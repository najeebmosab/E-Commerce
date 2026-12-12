using ECommerce.Application.Features.Catalog;
using ECommerce.Infrastructure.Auditing;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.Infrastructure.Catalog;

internal static class CatalogRegistration
{
    public static IServiceCollection AddCatalog(this IServiceCollection services)
    {
        services.AddScoped<AuditTrail>();
        services.AddScoped<ICategoryService, CategoryService>();
        services.AddScoped<IBrandService, BrandService>();
        services.AddScoped<IProductService, ProductService>();
        services.AddScoped<IVariantService, VariantService>();
        return services;
    }
}
