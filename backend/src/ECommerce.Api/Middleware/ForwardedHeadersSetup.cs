using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace ECommerce.Api.Middleware;

/// <summary>
/// Reverse-proxy support (performance audit, rate-limit partitioning). Behind a proxy every request arrives from the
/// proxy's address, so without this all visitors would share one rate-limit partition. Forwarded headers are honoured
/// <b>only</b> from the proxies listed in <c>ForwardedHeaders:KnownProxies</c> (addresses) or
/// <c>ForwardedHeaders:KnownNetworks</c> (CIDR, for example <c>10.0.0.0/8</c>); with neither set nothing is trusted and a
/// client-supplied <c>X-Forwarded-For</c> is ignored. Loopback is not trusted implicitly. One hop only
/// (<c>ForwardLimit = 1</c>), so a forged chain cannot choose the address that is rate-limited.
/// </summary>
public static class ForwardedHeadersSetup
{
    public const string ProxiesKey = "ForwardedHeaders:KnownProxies";
    public const string NetworksKey = "ForwardedHeaders:KnownNetworks";

    public static IServiceCollection AddTrustedForwardedHeaders(this IServiceCollection services, IConfiguration configuration)
    {
        var proxies = Values(configuration, ProxiesKey);
        var networks = Values(configuration, NetworksKey);
        if (proxies.Length == 0 && networks.Length == 0)
        {
            return services;
        }

        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
            options.ForwardLimit = 1;
            options.KnownProxies.Clear();
            options.KnownIPNetworks.Clear();
            foreach (var proxy in proxies)
            {
                options.KnownProxies.Add(IPAddress.Parse(proxy));
            }

            foreach (var network in networks)
            {
                var parts = network.Split('/');
                if (parts.Length != 2 || !IPAddress.TryParse(parts[0], out var address) || !int.TryParse(parts[1], out var prefix)
                    || prefix < 1 || prefix > (address.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork ? 32 : 128))
                {
                    throw new InvalidOperationException(
                        $"ForwardedHeaders:KnownNetworks entry '{network}' is not a valid CIDR with a prefix of at least 1 (a /0 network would trust every caller).");
                }

                options.KnownIPNetworks.Add(new System.Net.IPNetwork(address, prefix));
            }
        });
        services.AddSingleton<ForwardedHeadersMarker>();
        return services;
    }

    /// <summary>A list (array in appsettings) or a comma separated single value (environment variable).</summary>
    private static string[] Values(IConfiguration configuration, string key)
    {
        var section = configuration.GetSection(key);
        var items = section.GetChildren().Select(child => child.Value).Append(section.Value);
        return items.Where(item => !string.IsNullOrWhiteSpace(item))
            .SelectMany(item => item!.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)).ToArray();
    }

    /// <summary>Must be the first middleware, so logging, HTTPS redirection and rate limiting see the real client.</summary>
    public static IApplicationBuilder UseTrustedForwardedHeaders(this IApplicationBuilder app)
    {
        if (app.ApplicationServices.GetService<ForwardedHeadersMarker>() is not null)
        {
            app.UseForwardedHeaders();
        }

        return app;
    }

    internal sealed class ForwardedHeadersMarker;
}
