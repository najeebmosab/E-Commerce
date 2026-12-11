namespace ECommerce.Infrastructure.Identity;

public sealed class AccountOptions
{
    public const string Section = "Auth";

    /// <summary>The address of the web application, used for links in e-mails. Never taken from a request.</summary>
    public string PublicBaseUrl { get; set; } = "";

    public TimeSpan ResetTokenLifetime { get; set; } = TimeSpan.FromHours(1);
}
