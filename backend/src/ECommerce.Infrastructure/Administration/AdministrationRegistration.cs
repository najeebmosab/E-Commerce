using ECommerce.Application.Features.Administration;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.Infrastructure.Administration;

internal static class AdministrationRegistration
{
    public static IServiceCollection AddAdministration(this IServiceCollection services)
    {
        services.AddSingleton<ReportingDays>();
        services.AddSingleton(sp => new DashboardSummaryCache(
            sp.GetRequiredService<TimeProvider>(),
            int.TryParse(sp.GetRequiredService<Microsoft.Extensions.Configuration.IConfiguration>()["Dashboard:CacheSeconds"], out var seconds) ? seconds : 30));
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<ICustomerAdminService, CustomerAdminService>();
        services.AddScoped<IStoreSettingsService, StoreSettingsService>();
        services.AddScoped<IActivityLogService, ActivityLogService>();
        return services;
    }
}
