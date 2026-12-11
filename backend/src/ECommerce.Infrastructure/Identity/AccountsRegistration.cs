using ECommerce.Application.Abstractions;
using ECommerce.Application.Features.Auth;
using ECommerce.Infrastructure.Email;
using ECommerce.Infrastructure.Persistence;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ECommerce.Infrastructure.Identity;

internal static class AccountsRegistration
{
    private const int HashIterations = 210_000;

    public static IServiceCollection AddAccounts(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<AccountOptions>()
            .Bind(configuration.GetSection(AccountOptions.Section))
            .Validate(
                options => Uri.TryCreate(options.PublicBaseUrl, UriKind.Absolute, out var url)
                    && (url.Scheme == Uri.UriSchemeHttps || url.IsLoopback),
                "Auth:PublicBaseUrl must be the https address of the web application (http only for localhost).")
            .ValidateOnStart();

        // Keys that protect reset tokens. The default location is outside the repository.
        services.AddDataProtection().SetApplicationName("e-ecommerc");

        services.AddIdentityCore<ApplicationUser>(identity =>
            {
                identity.User.RequireUniqueEmail = true;
                identity.User.AllowedUserNameCharacters = ""; // The user name is the e-mail, validated at the API.
                identity.Password.RequiredLength = PasswordRules.CustomerMinimum;
                identity.Password.RequiredUniqueChars = 1;
                identity.Password.RequireDigit = false;
                identity.Password.RequireLowercase = false;
                identity.Password.RequireUppercase = false;
                identity.Password.RequireNonAlphanumeric = false;
                identity.Lockout.MaxFailedAccessAttempts = 5;
                identity.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
                identity.Lockout.AllowedForNewUsers = true;
            })
            .AddRoles<IdentityRole<Guid>>()
            .AddEntityFrameworkStores<AppDbContext>()
            .AddDefaultTokenProviders()
            .AddPasswordValidator<PasswordRules>();

        services.Configure<PasswordHasherOptions>(options => options.IterationCount = HashIterations);
        services.AddOptions<DataProtectionTokenProviderOptions>()
            .Configure<IOptions<AccountOptions>>((token, account) => token.TokenLifespan = account.Value.ResetTokenLifetime);

        services.AddScoped<IAccountService, AccountService>();
        services.AddScoped<AdminBootstrapper>();
        services.AddSingleton<PasswordResetQueue>();
        services.AddHostedService<PasswordResetMailer>();
        services.AddSingleton<SessionCleanupService>();
        services.AddHostedService(provider => provider.GetRequiredService<SessionCleanupService>());
        services.AddSingleton<IEmailSender>(provider =>
        {
            var environment = provider.GetRequiredService<IHostEnvironment>();
            if (environment.IsProduction())
            {
                return new UnconfiguredEmailSender(provider.GetRequiredService<ILogger<UnconfiguredEmailSender>>());
            }

            var folder = provider.GetRequiredService<IConfiguration>()["Email:Folder"] ?? "App_Data/mail";
            return new FileEmailSender(Path.GetFullPath(folder, environment.ContentRootPath), provider.GetRequiredService<TimeProvider>());
        });
        return services;
    }
}
