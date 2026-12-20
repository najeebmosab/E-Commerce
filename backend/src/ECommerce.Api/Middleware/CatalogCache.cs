using Microsoft.AspNetCore.OutputCaching;

namespace ECommerce.Api.Middleware;

/// <summary>
/// A short, bounded, in-memory cache for the public catalog reads only (categories, brands, store, product list and
/// product page). It exists because the catalog queries, not the web server, were what limited throughput (performance
/// audit B1). Only anonymous GET responses are stored (the output cache never stores a request that carries an
/// Authorization header or a response that sets a cookie), the key includes the whole query string and the language
/// header, concurrent misses for one key wait for a single database call, and the cache is emptied by every successful
/// administration, order or payment write. Nothing about a price or a quantity is taken from it at checkout: the cart,
/// quote and order services always read the database.
/// </summary>
public static class CatalogCache
{
    public const string Policy = "PublicCatalog";
    public const string Tag = "catalog";
    public const string SecondsKey = "Catalog:CacheSeconds";
    private const int DefaultSeconds = 10;

    public static IServiceCollection AddCatalogCache(this IServiceCollection services, IConfiguration configuration)
    {
        var seconds = configuration.GetValue(SecondsKey, DefaultSeconds);
        services.AddOutputCache(options =>
        {
            options.SizeLimit = 32 * 1024 * 1024;
            options.MaximumBodySize = 512 * 1024;
            options.AddPolicy(Policy, builder =>
            {
                if (seconds <= 0)
                {
                    builder.NoCache();
                    return;
                }

                builder.Expire(TimeSpan.FromSeconds(seconds)).SetVaryByQuery("*").SetVaryByHeader("Accept-Language").Tag(Tag);
            });
        });
        return services;
    }

    /// <summary>Empties the catalog cache after any successful write that can change what the storefront shows.</summary>
    public static IApplicationBuilder UseCatalogCacheEviction(this IApplicationBuilder app) =>
        app.Use(async (context, next) =>
        {
            await next();
            var request = context.Request;
            if (HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method) || HttpMethods.IsOptions(request.Method)
                || context.Response.StatusCode >= 400)
            {
                return;
            }

            var path = request.Path;
            if (path.StartsWithSegments("/api/v1/admin") || path.StartsWithSegments("/api/v1/orders")
                || path.StartsWithSegments("/api/v1/payments"))
            {
                await context.RequestServices.GetRequiredService<IOutputCacheStore>()
                    .EvictByTagAsync(Tag, context.RequestAborted);
            }
        });
}
