using ECommerce.Domain.Common;
using ECommerce.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace ECommerce.Infrastructure.Identity;

/// <summary>
/// Creates the first administrator from external configuration (DEC-037). There are no default
/// credentials, an existing administrator is never changed, and the password is never printed.
/// </summary>
public sealed class AdminBootstrapper(
    AppDbContext db, UserManager<ApplicationUser> users, IConfiguration configuration, TimeProvider clock)
{
    public const string EmailKey = "Bootstrap:AdminEmail";
    public const string PasswordKey = "Bootstrap:AdminPassword";

    public async Task<(bool Succeeded, string Message)> CreateFirstAdminAsync(CancellationToken cancellationToken)
    {
        var admins = from userRole in db.UserRoles
                     join role in db.Roles on userRole.RoleId equals role.Id
                     where role.Name == RoleNames.Admin
                     select userRole;
        if (await admins.AnyAsync(cancellationToken))
        {
            return (true, "An administrator already exists. Nothing was changed.");
        }

        var email = configuration[EmailKey]?.Trim();
        var password = configuration[PasswordKey];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrEmpty(password))
        {
            return (false, $"Set {EmailKey} and {PasswordKey} with user secrets or environment variables. See README.md.");
        }

        if (password.Length < PasswordRules.AdminMinimum)
        {
            return (false, $"An administrator password needs at least {PasswordRules.AdminMinimum} characters.");
        }

        return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            var user = new ApplicationUser
            {
                Id = Guid.CreateVersion7(),
                UserName = email,
                Email = email,
                FullName = configuration["Bootstrap:AdminName"] ?? "Administrator",
                PreferredLanguage = LanguageCodes.English,
                CreatedAtUtc = clock.GetUtcNow().UtcDateTime,
            };
            var result = await users.CreateAsync(user, password);
            if (result.Succeeded)
            {
                result = await users.AddToRoleAsync(user, RoleNames.Admin);
            }

            if (!result.Succeeded)
            {
                return (false, "The administrator was not created: " + string.Join(", ", result.Errors.Select(e => e.Code)));
            }

            await transaction.CommitAsync(cancellationToken);
            return (true, "The administrator was created.");
        });
    }
}
