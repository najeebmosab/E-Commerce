using ECommerce.Application.Common;

namespace ECommerce.Application.Features.Auth;

/// <summary>A signed-in session. <paramref name="RefreshToken"/> goes into the cookie and nowhere else.</summary>
public sealed record SessionGrant(Guid SessionId, Me User, string RefreshToken, DateTime RefreshExpiresAtUtc);

/// <summary>Accounts and sessions. Implemented with ASP.NET Core Identity in Infrastructure.</summary>
public interface IAccountService
{
    Task<Result<SessionGrant>> RegisterAsync(RegisterRequest request, string? userAgent, CancellationToken cancellationToken);
    Task<Result<SessionGrant>> LoginAsync(LoginRequest request, string? userAgent, CancellationToken cancellationToken);
    Task<Result<SessionGrant>> RefreshAsync(string? refreshToken, CancellationToken cancellationToken);

    /// <summary>Succeeds whether or not the token still identifies a session.</summary>
    Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken);

    /// <summary>Queues the work and returns at once, so timing says nothing about whether the account exists.</summary>
    void RequestPasswordReset(ForgotPasswordRequest request);

    Task<Result<Done>> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken);

    /// <summary>True while the session is not revoked or past its end and its user is active.</summary>
    Task<bool> IsSessionActiveAsync(Guid sessionId, Guid userId, CancellationToken cancellationToken);

    Task<Me?> GetAsync(Guid userId, CancellationToken cancellationToken);
    Task<Me?> UpdateAsync(Guid userId, UpdateMeRequest request, CancellationToken cancellationToken);
    Task<Result<Done>> ChangePasswordAsync(
        Guid userId, Guid currentSessionId, ChangePasswordRequest request, CancellationToken cancellationToken);
}
