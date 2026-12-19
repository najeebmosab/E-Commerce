using ECommerce.Application.Features.Administration;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.Infrastructure.Administration;

internal static class AdministrationRegistration
{
    public static IServiceCollection AddAdministration(this IServiceCollection services)
    {
        services.AddSingleton<ReportingDays>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<ICustomerAdminService, CustomerAdminService>();
        services.AddScoped<IStoreSettingsService, StoreSettingsService>();
        services.AddScoped<IActivityLogService, ActivityLogService>();
        return services;
    }
}
