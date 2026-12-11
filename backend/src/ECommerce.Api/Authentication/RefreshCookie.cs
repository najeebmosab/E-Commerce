namespace ECommerce.Api.Authentication;

/// <summary>The refresh token lives only here: scripts cannot read it, and it is sent only to /api/v1/auth.</summary>
public static class RefreshCookie
{
    public const string Name = "__Secure-rt";
    private const string Path = "/api/v1/auth";

    public static string? Read(HttpRequest request) => request.Cookies[Name];

    public static void Set(HttpResponse response, string token, DateTime expiresAtUtc) =>
        response.Cookies.Append(Name, token, Options(new DateTimeOffset(expiresAtUtc, TimeSpan.Zero)));

    public static void Clear(HttpResponse response) => response.Cookies.Delete(Name, Options(null));

    private static CookieOptions Options(DateTimeOffset? expires) => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = Path,
        Expires = expires,
        IsEssential = true,
    };
}
