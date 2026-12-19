using ECommerce.Infrastructure.Administration;
using ECommerce.Infrastructure.Payments;
using ECommerce.Application.Abstractions;
using ECommerce.Infrastructure.Carts;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Identity;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace ECommerce.Infrastructure;

public sealed class DatabaseOptions
{
    public const string ConnectionStringName = "Default";

    public string ConnectionString { get; set; } = "";
}

public static class DependencyInjection
{
    private const int SqlServer2022 = 160;

    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<DatabaseOptions>()
            .Configure(options => options.ConnectionString =
                configuration.GetConnectionString(DatabaseOptions.ConnectionStringName) ?? "")
            .Validate(
                options => !string.IsNullOrWhiteSpace(options.ConnectionString),
                "ConnectionStrings:Default is missing. Set it with 'dotnet user-secrets' in development, "
                + "or the ConnectionStrings__Default environment variable. See README.md.")
            .ValidateOnStart();

        services.AddDbContext<AppDbContext>((provider, options) => options.UseSqlServer(
            provider.GetRequiredService<IOptions<DatabaseOptions>>().Value.ConnectionString,
            sql => sql.UseCompatibilityLevel(SqlServer2022).EnableRetryOnFailure(maxRetryCount: 3)));

        services.AddScoped<IDatabaseStatus, DatabaseStatus>();
        services.AddScoped<ReferenceDataSeeder>();
        services.AddSingleton(TimeProvider.System);
        services.AddAccounts(configuration);
        services.AddCatalog();
        services.AddCustomerShopping();
        services.AddPayments(configuration);
        services.AddAdministration();
        return services;
    }
}
