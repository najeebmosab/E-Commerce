using System.Security.Claims;
using ECommerce.Api.Errors;
using ECommerce.Api.Middleware;
using ECommerce.Application.Abstractions;
using ECommerce.Application.Features.Auth;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace ECommerce.Api.Authentication;

public static class Policies
{
    public const string Admin = "Admin";
    public const string Customer = "Customer";
}

public static class AuthenticationSetup
{
    private const string SessionEnded = "auth.session-ended";

    public static IServiceCollection AddApiAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.Section))
            .Validate(
                options => options.HasUsableKey(),
                "Auth:SigningKey is missing or too short (base64, at least 32 bytes). Set it with 'dotnet user-secrets' "
                + "in development, or the Auth__SigningKey environment variable. See README.md.")
            .Validate(
                options => options.Issuer.Length > 0 && options.Audience.Length > 0,
                "Auth:Issuer and Auth:Audience are required.")
            .ValidateOnStart();

        services.AddSingleton<AccessTokenIssuer>();
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>, TimeProvider>((bearer, jwt, clock) =>
            {
                bearer.MapInboundClaims = false;
                bearer.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = jwt.Value.Issuer,
                    ValidAudience = jwt.Value.Audience,
                    IssuerSigningKey = jwt.Value.Key(),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    RequireSignedTokens = true,
                    RequireExpirationTime = true,
                    NameClaimType = ClaimNames.UserId,
                    RoleClaimType = ClaimNames.Role,
                    LifetimeValidator = (_, expires, _, _) => expires > clock.GetUtcNow().UtcDateTime,
                };
                bearer.Events = new JwtBearerEvents
                {
                    OnTokenValidated = CheckSession,
                    OnChallenge = Challenge,
                };
            });

        services.AddAuthorizationBuilder()
            // Deny by default: an endpoint is public only if it says so.
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build())
            .AddPolicy(Policies.Admin, policy => policy.RequireRole(Policies.Admin))
            .AddPolicy(Policies.Customer, policy => policy.RequireRole(Policies.Customer));
        return services;
    }

    /// <summary>
    /// A valid signature is not enough: the session must still exist and its user be active. This is what
    /// makes sign-out, password reset and deactivation take effect on the very next request (DEC-021).
    /// </summary>
    private static async Task CheckSession(TokenValidatedContext context)
    {
        var accounts = context.HttpContext.RequestServices.GetRequiredService<IAccountService>();
        if (!Guid.TryParse(context.Principal?.FindFirstValue(ClaimNames.UserId), out var userId)
            || !Guid.TryParse(context.Principal.FindFirstValue(ClaimNames.SessionId), out var sessionId)
            || !await accounts.IsSessionActiveAsync(sessionId, userId, context.HttpContext.RequestAborted))
        {
            context.HttpContext.Items[SessionEnded] = true;
            context.Fail("The session has ended.");
        }
    }

    private static async Task Challenge(JwtBearerChallengeContext context)
    {
        context.HandleResponse();
        var code = context.HttpContext.Items.ContainsKey(SessionEnded) ? ErrorCodes.SessionExpired : ErrorCodes.Unauthenticated;
        context.Response.Headers.WWWAuthenticate = JwtBearerDefaults.AuthenticationScheme;
        await ApiErrors.WriteAsync(context.HttpContext, StatusCodes.Status401Unauthorized, code);
    }
}

public sealed class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public Guid UserId => Guid.Parse(Claim(ClaimNames.UserId));
    public Guid SessionId => Guid.Parse(Claim(ClaimNames.SessionId));
    public string Role => Claim(ClaimNames.Role);
    public string? CorrelationId => accessor.HttpContext is { } http ? CorrelationIdMiddleware.Get(http) : null;

    private string Claim(string name) => accessor.HttpContext?.User.FindFirstValue(name)
        ?? throw new InvalidOperationException("There is no signed-in user on this request.");
}
