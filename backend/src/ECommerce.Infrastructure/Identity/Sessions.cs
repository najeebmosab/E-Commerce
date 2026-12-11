namespace ECommerce.Infrastructure.Identity;

public enum SessionRevocationReason { Logout, TokenReuse, PasswordChanged, PasswordReset, Deactivated }

public class AuthSession
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime LastUsedAtUtc { get; set; }
    public DateTime AbsoluteExpiresAtUtc { get; set; }
    public DateTime? RevokedAtUtc { get; set; }
    public SessionRevocationReason? RevokedReason { get; set; }
    public string? UserAgent { get; set; }
}

public class RefreshToken
{
    public long Id { get; set; }
    public Guid SessionId { get; set; }
    public byte[] TokenHash { get; set; } = [];
    public DateTime IssuedAtUtc { get; set; }
    public DateTime ExpiresAtUtc { get; set; }
    public DateTime? ConsumedAtUtc { get; set; }
}
