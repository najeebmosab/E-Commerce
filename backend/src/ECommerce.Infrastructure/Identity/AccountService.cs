using ECommerce.Application.Common;
using System.Buffers.Text;
using System.Security.Cryptography;
using System.Text;
using ECommerce.Application.Features.Auth;
using ECommerce.Domain.Auditing;
using ECommerce.Domain.Common;
using ECommerce.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace ECommerce.Infrastructure.Identity;

/// <summary>Flows from docs/security/AUTHENTICATION_FLOWS.md.</summary>
public sealed partial class AccountService(
    AppDbContext db,
    UserManager<ApplicationUser> users,
    PasswordResetQueue resetQueue,
    TimeProvider clock,
    ILogger<AccountService> logger) : IAccountService
{
    private const int UserAgentLength = 256;

    /// <summary>Verified when there is no such user, so that the answer takes as long as a wrong password.</summary>
    private static string? _decoyHash;

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task<Result<SessionGrant>> RegisterAsync(
        RegisterRequest request, string? userAgent, CancellationToken cancellationToken)
    {
        var email = request.Email!.Trim();
        if (await users.FindByEmailAsync(email) is not null)
        {
            return AppError.DuplicateEmail;
        }

        try
        {
            return await InTransaction<Result<SessionGrant>>(async () =>
            {
                var user = new ApplicationUser
                {
                    Id = Guid.CreateVersion7(),
                    UserName = email,
                    Email = email,
                    FullName = request.FullName!.Trim(),
                    PreferredLanguage = request.Language ?? LanguageCodes.English,
                    CreatedAtUtc = Now,
                };
                var created = await users.CreateAsync(user, request.Password!);
                if (!created.Succeeded)
                {
                    return created.Errors.Any(e => e.Code is "DuplicateEmail" or "DuplicateUserName")
                        ? AppError.DuplicateEmail
                        : PasswordFailure("password", created);
                }

                // The role is fixed here. Nothing in the request can choose it.
                Ensure(await users.AddToRoleAsync(user, RoleNames.Customer));
                return await StartSessionAsync(user, RoleNames.Customer, userAgent, cancellationToken);
            }, cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 2601 or 2627 })
        {
            // Two registrations for the same address at once: the unique index decides.
            return AppError.DuplicateEmail;
        }
    }

    public async Task<Result<SessionGrant>> LoginAsync(
        LoginRequest request, string? userAgent, CancellationToken cancellationToken)
    {
        var user = await users.FindByEmailAsync(request.Email!.Trim());
        if (user is null)
        {
            _decoyHash ??= users.PasswordHasher.HashPassword(new ApplicationUser(), Guid.NewGuid().ToString());
            users.PasswordHasher.VerifyHashedPassword(new ApplicationUser(), _decoyHash, request.Password!);
            return AppError.InvalidCredentials;
        }

        var lockedOut = await users.IsLockedOutAsync(user);
        var correct = await users.CheckPasswordAsync(user, request.Password!);
        if (lockedOut)
        {
            // Same answer as a wrong password, even when it is right.
            return AppError.InvalidCredentials;
        }

        if (!correct)
        {
            await CountFailureAsync(user, cancellationToken);
            return AppError.InvalidCredentials;
        }

        // Only someone who knows the password learns that the account is deactivated.
        if (!user.IsActive)
        {
            return AppError.AccountDeactivated;
        }

        if (user.AccessFailedCount > 0)
        {
            Ensure(await users.ResetAccessFailedCountAsync(user));
        }

        var role = await RoleOfAsync(user);
        return await StartSessionAsync(user, role, userAgent, cancellationToken);
    }

    public async Task<Result<SessionGrant>> RefreshAsync(string? refreshToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(refreshToken))
        {
            return AppError.SessionExpired;
        }

        var hash = Hash(refreshToken);
        var found = await (
            from token in db.RefreshTokens.AsNoTracking()
            join session in db.AuthSessions.AsNoTracking() on token.SessionId equals session.Id
            join user in db.Users.AsNoTracking() on session.UserId equals user.Id
            where token.TokenHash == hash
            select new { Token = token, Session = session, User = user }).SingleOrDefaultAsync(cancellationToken);

        var now = Now;
        if (found is null || found.Session.RevokedAtUtc is not null
            || found.Session.AbsoluteExpiresAtUtc <= now || !found.User.IsActive)
        {
            return AppError.SessionExpired;
        }

        if (found.Token.ConsumedAtUtc is { } consumedAt)
        {
            if (now - consumedAt < SessionPolicy.SupersededWindow)
            {
                return AppError.RefreshSuperseded;
            }

            // An old token is being replayed: someone else has a copy. End the whole session.
            await RevokeAsync(db.AuthSessions.Where(s => s.Id == found.Session.Id), SessionRevocationReason.TokenReuse, cancellationToken);
            await AuditAsync("security.refresh_token_reuse", ActorType.System, found.User.Id, cancellationToken);
            LogTokenReuse(found.User.Id, found.Session.Id);
            return AppError.SessionExpired;
        }

        if (found.Token.ExpiresAtUtc <= now)
        {
            return AppError.SessionExpired;
        }

        var role = await RoleOfAsync(found.User);
        return await InTransaction<Result<SessionGrant>>(async () =>
        {
            // Only one request can consume a token; a parallel one finds it taken.
            var consumed = await db.RefreshTokens
                .Where(t => t.Id == found.Token.Id && t.ConsumedAtUtc == null)
                .ExecuteUpdateAsync(set => set.SetProperty(t => t.ConsumedAtUtc, now), cancellationToken);
            if (consumed == 0)
            {
                return AppError.RefreshSuperseded;
            }

            var expires = SessionPolicy.RefreshExpiry(now, role == RoleNames.Admin, found.Session.AbsoluteExpiresAtUtc);
            var next = AddRefreshToken(found.Session.Id, now, expires);
            await db.SaveChangesAsync(cancellationToken);
            await db.AuthSessions.Where(s => s.Id == found.Session.Id)
                .ExecuteUpdateAsync(set => set.SetProperty(s => s.LastUsedAtUtc, now), cancellationToken);
            return new SessionGrant(found.Session.Id, ToMe(found.User, role), next, expires);
        }, cancellationToken);
    }

    public async Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(refreshToken))
        {
            return;
        }

        var hash = Hash(refreshToken);
        await RevokeAsync(
            db.AuthSessions.Where(s => db.RefreshTokens.Any(t => t.SessionId == s.Id && t.TokenHash == hash)),
            SessionRevocationReason.Logout,
            cancellationToken);
    }

    public void RequestPasswordReset(ForgotPasswordRequest request) =>
        resetQueue.Enqueue(new PasswordResetJob(request.Email!.Trim(), request.Language));

    public async Task<Result<Done>> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        if (DecodeToken(request.Token!) is not { } token)
        {
            return AppError.ResetTokenInvalid;
        }

        return await InTransaction<Result<Done>>(async () =>
        {
            var user = await users.FindByEmailAsync(request.Email!.Trim());
            if (user is null || !user.IsActive)
            {
                return AppError.ResetTokenInvalid;
            }

            // Identity's token is signed, expires, is bound to this purpose, and carries the security
            // stamp, which a successful reset changes. That is what makes it single use.
            var reset = await users.ResetPasswordAsync(user, token, request.NewPassword!);
            if (!reset.Succeeded)
            {
                return reset.Errors.Any(e => e.Code is "InvalidToken" or "ConcurrencyFailure")
                    ? AppError.ResetTokenInvalid
                    : PasswordFailure("newPassword", reset);
            }

            Ensure(await users.SetLockoutEndDateAsync(user, null));
            Ensure(await users.ResetAccessFailedCountAsync(user));
            await RevokeAsync(db.AuthSessions.Where(s => s.UserId == user.Id), SessionRevocationReason.PasswordReset, cancellationToken);
            return default(Done);
        }, cancellationToken);
    }

    public Task<bool> IsSessionActiveAsync(Guid sessionId, Guid userId, CancellationToken cancellationToken)
    {
        var now = Now;
        return db.AuthSessions.AnyAsync(
            s => s.Id == sessionId && s.UserId == userId && s.RevokedAtUtc == null && s.AbsoluteExpiresAtUtc > now
                && db.Users.Any(u => u.Id == userId && u.IsActive),
            cancellationToken);
    }

    public async Task<Me?> GetAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);
        return user is null ? null : ToMe(user, await RoleOfAsync(user));
    }

    public async Task<Me?> UpdateAsync(Guid userId, UpdateMeRequest request, CancellationToken cancellationToken)
    {
        var user = await db.Users.SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null)
        {
            return null;
        }

        user.FullName = request.FullName!.Trim();
        user.PhoneNumber = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim();
        user.PreferredLanguage = request.Language!;
        Ensure(await users.UpdateAsync(user));
        return ToMe(user, await RoleOfAsync(user));
    }

    public Task<Result<Done>> ChangePasswordAsync(
        Guid userId, Guid currentSessionId, ChangePasswordRequest request, CancellationToken cancellationToken) =>
        InTransaction<Result<Done>>(async () =>
        {
            var user = await db.Users.SingleAsync(u => u.Id == userId, cancellationToken);
            if (!await users.CheckPasswordAsync(user, request.CurrentPassword!))
            {
                return AppError.PasswordIncorrect;
            }

            var changed = await users.ChangePasswordAsync(user, request.CurrentPassword!, request.NewPassword!);
            if (!changed.Succeeded)
            {
                return PasswordFailure("newPassword", changed);
            }

            await RevokeAsync(
                db.AuthSessions.Where(s => s.UserId == userId && s.Id != currentSessionId),
                SessionRevocationReason.PasswordChanged,
                cancellationToken);
            return default(Done);
        }, cancellationToken);

    private async Task<SessionGrant> StartSessionAsync(
        ApplicationUser user, string role, string? userAgent, CancellationToken cancellationToken)
    {
        var now = Now;
        var isAdmin = role == RoleNames.Admin;
        var session = new AuthSession
        {
            Id = Guid.CreateVersion7(),
            UserId = user.Id,
            CreatedAtUtc = now,
            LastUsedAtUtc = now,
            AbsoluteExpiresAtUtc = now + SessionPolicy.For(isAdmin).Absolute,
            UserAgent = userAgent is { Length: > UserAgentLength } ? userAgent[..UserAgentLength] : userAgent,
        };
        db.AuthSessions.Add(session);
        var expires = SessionPolicy.RefreshExpiry(now, isAdmin, session.AbsoluteExpiresAtUtc);
        var refreshToken = AddRefreshToken(session.Id, now, expires);
        await db.SaveChangesAsync(cancellationToken);
        return new SessionGrant(session.Id, ToMe(user, role), refreshToken, expires);
    }

    /// <returns>The token for the cookie. Only its hash is stored.</returns>
    private string AddRefreshToken(Guid sessionId, DateTime now, DateTime expires)
    {
        var value = Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(32));
        db.RefreshTokens.Add(new RefreshToken
        {
            SessionId = sessionId,
            TokenHash = Hash(value),
            IssuedAtUtc = now,
            ExpiresAtUtc = expires,
        });
        return value;
    }

    private async Task CountFailureAsync(ApplicationUser user, CancellationToken cancellationToken)
    {
        // Parallel guesses collide on the user's concurrency stamp; reload so that none goes uncounted.
        for (var attempt = 0; attempt < 5; attempt++)
        {
            if ((await users.AccessFailedAsync(user)).Succeeded)
            {
                if (await users.IsLockedOutAsync(user))
                {
                    await AuditAsync("security.account_locked", ActorType.Anonymous, user.Id, cancellationToken);
                    LogLockout(user.Id);
                }

                return;
            }

            await db.Entry(user).ReloadAsync(cancellationToken);
        }
    }

    private Task<int> RevokeAsync(IQueryable<AuthSession> sessions, SessionRevocationReason reason, CancellationToken cancellationToken)
    {
        var now = Now;
        return sessions.Where(s => s.RevokedAtUtc == null).ExecuteUpdateAsync(
            set => set.SetProperty(s => s.RevokedAtUtc, now).SetProperty(s => s.RevokedReason, reason),
            cancellationToken);
    }

    private async Task AuditAsync(string action, ActorType actor, Guid userId, CancellationToken cancellationToken)
    {
        db.AuditLogEntries.Add(new AuditLogEntry
        {
            ActorType = actor,
            Action = action,
            TargetType = "User",
            TargetId = userId.ToString(),
            CreatedAtUtc = Now,
        });
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Runs the work in one transaction, through the execution strategy that retries transient errors.</summary>
    private Task<T> InTransaction<T>(Func<Task<T>> work, CancellationToken cancellationToken) =>
        db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            var result = await work();
            await transaction.CommitAsync(cancellationToken);
            return result;
        });

    private async Task<string> RoleOfAsync(ApplicationUser user) => (await users.GetRolesAsync(user)).Single();

    private static Me ToMe(ApplicationUser user, string role) =>
        new(user.Id, user.FullName, user.Email!, user.PhoneNumber, role, user.PreferredLanguage);

    private static byte[] Hash(string token) => SHA256.HashData(Encoding.UTF8.GetBytes(token));

    private static string? DecodeToken(string encoded)
    {
        try
        {
            return Encoding.UTF8.GetString(Base64Url.DecodeFromChars(encoded));
        }
        catch (FormatException)
        {
            return null;
        }
    }

    private static Failure PasswordFailure(string field, IdentityResult result)
    {
        var problems = result.Errors.Select(error => error.Code switch
        {
            "PasswordTooShort" => new FieldProblem(field, "too_short", PasswordRules.CustomerMinimum),
            PasswordRules.TooShortForAdmin => new FieldProblem(field, "too_short", PasswordRules.AdminMinimum),
            PasswordRules.TooLong => new FieldProblem(field, "too_long"),
            PasswordRules.TooCommon => new FieldProblem(field, "not_allowed"),
            // Anything else is a bug or an outage, not something the caller can correct.
            _ => throw new InvalidOperationException($"Identity operation failed: {error.Code}"),
        }).ToList();
        return new Failure(AppError.ValidationFailed, problems);
    }

    private static void Ensure(IdentityResult result)
    {
        if (!result.Succeeded)
        {
            throw new InvalidOperationException($"Identity operation failed: {string.Join(", ", result.Errors.Select(e => e.Code))}");
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Refresh token reuse: session {SessionId} of user {UserId} revoked")]
    private partial void LogTokenReuse(Guid userId, Guid sessionId);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Account {UserId} locked after repeated failed sign-ins")]
    private partial void LogLockout(Guid userId);
}
