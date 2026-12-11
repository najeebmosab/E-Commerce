namespace ECommerce.Application.Features.Auth;

/// <summary>Lifetimes approved in DEC-045.</summary>
public static class SessionPolicy
{
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromMinutes(10);

    /// <summary>A token consumed this recently is a parallel refresh, not theft.</summary>
    public static readonly TimeSpan SupersededWindow = TimeSpan.FromSeconds(10);

    public static SessionLifetime For(bool isAdmin) => isAdmin
        ? new(Idle: TimeSpan.FromHours(8), Absolute: TimeSpan.FromHours(24))
        : new(Idle: TimeSpan.FromDays(7), Absolute: TimeSpan.FromDays(30));

    /// <summary>A refresh token lives for the idle time, but never past the end of its session.</summary>
    public static DateTime RefreshExpiry(DateTime now, bool isAdmin, DateTime sessionEnds)
    {
        var idleEnds = now + For(isAdmin).Idle;
        return idleEnds < sessionEnds ? idleEnds : sessionEnds;
    }
}

public sealed record SessionLifetime(TimeSpan Idle, TimeSpan Absolute);
