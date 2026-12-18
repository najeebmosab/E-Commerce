using ECommerce.Application.Features.Catalog;
using ECommerce.Application.Features.Inventory;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Catalog.Media;
using ECommerce.Infrastructure.Inventory;
using Microsoft.Extensions.Configuration;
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
        services.AddScoped<IImageService, ImageService>();
        services.AddScoped<IStorefrontService, StorefrontService>();
        services.AddScoped<IInventoryService, InventoryService>();
        services.AddScoped<IStockWriter, StockWriter>();
        services.AddScoped<ICouponWriter, CouponWriter>();
        services.AddScoped<DemoCatalogSeeder>();
        services.AddScoped<DemoCatalogExpander>();
        services.AddScoped<DemoPictureRepairer>();
        services.AddSingleton<ImageProcessor>();
        services.AddSingleton<IMediaStorage>(provider => new FileMediaStorage(
            provider.GetRequiredService<IConfiguration>()["Storage:Folder"] ?? "App_Data/media"));
        return services;
    }
}
