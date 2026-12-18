using System.Net;
using ECommerce.Application.Features.Payments;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

namespace ECommerce.Infrastructure.Payments;

internal static class PaymentsRegistration
{
    public static IServiceCollection AddPayments(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<PaymentOptions>()
            .Bind(configuration.GetSection(PaymentOptions.Section))
            .Validate(
                options => options.HasUsableSecret,
                "Payments:GatewaySecret is missing or too short (at least 32 characters). Set it with 'dotnet user-secrets' "
                + "in development, or the Payments__GatewaySecret environment variable. See README.md.")
            .Validate<IHostEnvironment>(
                (options, environment) => !(environment.IsProduction() && options.SimulatorEnabled),
                "Payments:SimulatorEnabled must be false in Production: the sandbox gateway confirms orders without real payment.")
            .ValidateOnStart();

        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<IPaymentSimulator, PaymentSimulator>();
        services.AddScoped<IPaymentNotifications, PaymentNotificationService>();
        services.AddSingleton<SimulatedGateway>();
        services.AddSingleton<INotificationSender>(provider =>
        {
            var options = provider.GetRequiredService<IOptions<PaymentOptions>>();
            // The sandbox calls this very application. On a development machine that is a local address with a
            // development certificate, which is accepted for that address and only while the simulator is on.
            var handler = new SocketsHttpHandler
            {
                SslOptions = { RemoteCertificateValidationCallback = (_, _, _, errors) =>
                    errors == System.Net.Security.SslPolicyErrors.None
                    || (options.Value.SimulatorEnabled && IsLoopback(options.Value.PublicBaseUrl)) },
            };
            return new HttpNotificationSender(new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(15) }, options);
        });
        return services;
    }

    private static bool IsLoopback(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri)
        && (uri.IsLoopback || IPAddress.TryParse(uri.Host, out var address) && IPAddress.IsLoopback(address));
}
