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
    /// <summary>
    /// Bumped by every successful write. It is part of the cache key and is read when a request <i>starts</i>, so a read that
    /// began before a write can only store its (possibly old) answer under the old key, which no later request asks for:
    /// the "slow read repopulates the cache after the eviction" race cannot serve stale data after the write returned.
    /// </summary>
    internal sealed class Version
    {
        private long value;
        public long Current => Interlocked.Read(ref value);
        public void Bump() => Interlocked.Increment(ref value);
    }

    public const string Policy = "PublicCatalog";
    public const string Tag = "catalog";
    public const string SecondsKey = "Catalog:CacheSeconds";
    private const int DefaultSeconds = 10;

    public static IServiceCollection AddCatalogCache(this IServiceCollection services, IConfiguration configuration)
    {
        var seconds = configuration.GetValue(SecondsKey, DefaultSeconds);
        var version = new Version();
        services.AddSingleton(version);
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

                builder.Expire(TimeSpan.FromSeconds(seconds)).SetVaryByQuery("*").SetVaryByHeader("Accept-Language")
                    .VaryByValue(_ => new KeyValuePair<string, string>("catalog-version", version.Current.ToString())).Tag(Tag);
            });
        });
        return services;
    }

    private static bool IsCatalogWrite(HttpRequest request) =>
        !(HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method) || HttpMethods.IsOptions(request.Method))
        && (request.Path.StartsWithSegments("/api/v1/admin") || request.Path.StartsWithSegments("/api/v1/orders")
            || request.Path.StartsWithSegments("/api/v1/payments") || request.Path.StartsWithSegments("/api/v1/sim-gateway"));

    /// <summary>
    /// Empties the catalog cache after any successful write that can change what the storefront shows. The key version is
    /// bumped twice: when the response starts (before the first byte can reach the client, so a client that reads right after
    /// the write's response cannot hit the old key) and again after the pipeline unwinds; the memory is released at the end.
    /// </summary>
    public static IApplicationBuilder UseCatalogCacheEviction(this IApplicationBuilder app) =>
        app.Use(async (context, next) =>
        {
            if (!IsCatalogWrite(context.Request))
            {
                await next();
                return;
            }

            var version = context.RequestServices.GetRequiredService<Version>();
            context.Response.OnStarting(() =>
            {
                if (context.Response.StatusCode < 400)
                {
                    version.Bump();
                }

                return Task.CompletedTask;
            });
            await next();
            if (context.Response.StatusCode >= 400)
            {
                return;
            }

            version.Bump();
            await context.RequestServices.GetRequiredService<IOutputCacheStore>().EvictByTagAsync(Tag, context.RequestAborted);
        });
}
