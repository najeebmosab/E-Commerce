using Microsoft.AspNetCore.Identity;

namespace ECommerce.Infrastructure.Identity;

/// <summary>
/// Rules beyond the 8-character minimum: a maximum, a longer minimum for administrators, and no password
/// from the list of the 1,000 most common ones. No composition rules.
/// </summary>
public sealed class PasswordRules : IPasswordValidator<ApplicationUser>
{
    public const int CustomerMinimum = 8;
    public const int AdminMinimum = 12;
    public const int Maximum = 128;

    public const string TooLong = "PasswordTooLong";
    public const string TooCommon = "PasswordTooCommon";
    public const string TooShortForAdmin = "PasswordTooShortForAdmin";

    private static readonly Lazy<HashSet<string>> CommonPasswords = new(Load);

    public async Task<IdentityResult> ValidateAsync(UserManager<ApplicationUser> manager, ApplicationUser user, string? password)
    {
        password ??= "";
        var errors = new List<IdentityError>();
        if (password.Length > Maximum)
        {
            errors.Add(new IdentityError { Code = TooLong });
        }

        if (CommonPasswords.Value.Contains(password))
        {
            errors.Add(new IdentityError { Code = TooCommon });
        }

        if (password.Length < AdminMinimum && await manager.IsInRoleAsync(user, RoleNames.Admin))
        {
            errors.Add(new IdentityError { Code = TooShortForAdmin });
        }

        return errors.Count == 0 ? IdentityResult.Success : IdentityResult.Failed([.. errors]);
    }

    private static HashSet<string> Load()
    {
        var assembly = typeof(PasswordRules).Assembly;
        using var stream = assembly.GetManifestResourceStream("common-passwords.txt")
            ?? throw new InvalidOperationException("The common password list is missing from the build.");
        using var reader = new StreamReader(stream);
        var passwords = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        while (reader.ReadLine() is { } line)
        {
            passwords.Add(line);
        }

        return passwords;
    }
}
