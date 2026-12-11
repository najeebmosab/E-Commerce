using ECommerce.Domain.Common;
using Microsoft.AspNetCore.Identity;

namespace ECommerce.Infrastructure.Identity;

/// <summary>Identity's user table plus the application columns. No authentication flow uses it before Stage 02.</summary>
public class ApplicationUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = null!;
    public string PreferredLanguage { get; set; } = LanguageCodes.English;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? DeactivatedAtUtc { get; set; }
}

public static class RoleNames
{
    public const string Admin = "Admin";
    public const string Customer = "Customer";
}
