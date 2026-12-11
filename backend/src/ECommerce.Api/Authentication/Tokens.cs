using ECommerce.Application.Features.Auth;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace ECommerce.Api.Authentication;

public sealed class JwtOptions
{
    public const string Section = "Auth";
    private const int MinimumKeyBytes = 32;

    /// <summary>Base64, at least 256 bits. From user secrets or the environment; there is no default.</summary>
    public string SigningKey { get; set; } = "";

    public string Issuer { get; set; } = "";
    public string Audience { get; set; } = "";

    public bool HasUsableKey()
    {
        var buffer = new byte[SigningKey.Length];
        return Convert.TryFromBase64String(SigningKey, buffer, out var length) && length >= MinimumKeyBytes;
    }

    public SymmetricSecurityKey Key() => new(Convert.FromBase64String(SigningKey));
}

public static class ClaimNames
{
    public const string UserId = "sub";
    public const string SessionId = "sid";
    public const string Role = "role";
}

public sealed class AccessTokenIssuer(IOptions<JwtOptions> options, TimeProvider clock)
{
    private static readonly JsonWebTokenHandler Handler = new();

    public AuthResult Issue(SessionGrant grant)
    {
        var jwt = options.Value;
        var now = clock.GetUtcNow().UtcDateTime;
        var expires = now + SessionPolicy.AccessTokenLifetime;
        var token = Handler.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = jwt.Issuer,
            Audience = jwt.Audience,
            IssuedAt = now,
            NotBefore = now,
            Expires = expires,
            Claims = new Dictionary<string, object>
            {
                [ClaimNames.UserId] = grant.User.Id.ToString(),
                [ClaimNames.SessionId] = grant.SessionId.ToString(),
                [ClaimNames.Role] = grant.User.Role,
                ["jti"] = Guid.NewGuid().ToString("N"),
            },
            SigningCredentials = new SigningCredentials(jwt.Key(), SecurityAlgorithms.HmacSha256),
        });
        return new AuthResult(token, expires, grant.User);
    }
}
