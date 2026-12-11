using ECommerce.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ECommerce.Infrastructure.Persistence.Configurations;

internal sealed class UserConfiguration : IEntityTypeConfiguration<ApplicationUser>
{
    public void Configure(EntityTypeBuilder<ApplicationUser> user)
    {
        user.Property(x => x.PhoneNumber).HasMaxLength(30);
        user.Property(x => x.FullName).HasMaxLength(100).IsRequired();
        user.Property(x => x.PreferredLanguage).LanguageCode().DefaultsTo("en", "DF_AspNetUsers_PreferredLanguage");
        user.Property(x => x.IsActive).DefaultsTo(true, "DF_AspNetUsers_IsActive");
        user.Property(x => x.CreatedAtUtc).DefaultUtcNow("AspNetUsers", "CreatedAtUtc");
        user.Check("CK_AspNetUsers_PreferredLanguage", "PreferredLanguage IN ('en', 'ar', 'he')");
        // Identity does not make e-mail unique in the database by default.
        user.HasIndex(x => x.NormalizedEmail).HasDatabaseName("EmailIndex").IsUnique().HasFilter("[NormalizedEmail] IS NOT NULL");
        user.HasIndex(x => x.CreatedAtUtc).IsDescending().HasDatabaseName("IX_AspNetUsers_CreatedAtUtc");
    }
}

internal sealed class UserRoleConfiguration : IEntityTypeConfiguration<IdentityUserRole<Guid>>
{
    public void Configure(EntityTypeBuilder<IdentityUserRole<Guid>> userRole)
    {
        userRole.HasIndex(x => x.RoleId).HasDatabaseName("IX_AspNetUserRoles_RoleId");
        // Exactly one role per user (DEC-004).
        userRole.HasIndex(x => x.UserId).IsUnique().HasDatabaseName("UX_AspNetUserRoles_OneRolePerUser");
    }
}

internal sealed class UserClaimConfiguration : IEntityTypeConfiguration<IdentityUserClaim<Guid>>
{
    public void Configure(EntityTypeBuilder<IdentityUserClaim<Guid>> claim) =>
        claim.HasIndex(x => x.UserId).HasDatabaseName("IX_AspNetUserClaims_UserId");
}

internal sealed class UserLoginConfiguration : IEntityTypeConfiguration<IdentityUserLogin<Guid>>
{
    public void Configure(EntityTypeBuilder<IdentityUserLogin<Guid>> login)
    {
        login.Property(x => x.LoginProvider).HasMaxLength(450);
        login.Property(x => x.ProviderKey).HasMaxLength(450);
        login.HasIndex(x => x.UserId).HasDatabaseName("IX_AspNetUserLogins_UserId");
    }
}

internal sealed class UserTokenConfiguration : IEntityTypeConfiguration<IdentityUserToken<Guid>>
{
    public void Configure(EntityTypeBuilder<IdentityUserToken<Guid>> token)
    {
        token.Property(x => x.LoginProvider).HasMaxLength(450);
        token.Property(x => x.Name).HasMaxLength(450);
    }
}

internal sealed class RoleClaimConfiguration : IEntityTypeConfiguration<IdentityRoleClaim<Guid>>
{
    public void Configure(EntityTypeBuilder<IdentityRoleClaim<Guid>> claim) =>
        claim.HasIndex(x => x.RoleId).HasDatabaseName("IX_AspNetRoleClaims_RoleId");
}

internal sealed class AuthSessionConfiguration : IEntityTypeConfiguration<AuthSession>
{
    public void Configure(EntityTypeBuilder<AuthSession> session)
    {
        session.ToTable("AuthSessions");
        session.Property(x => x.CreatedAtUtc).DefaultUtcNow("AuthSessions", "CreatedAtUtc");
        session.Property(x => x.LastUsedAtUtc).DefaultUtcNow("AuthSessions", "LastUsedAtUtc");
        session.Property(x => x.RevokedReason).HasConversion<string>().HasMaxLength(24).IsUnicode(false);
        session.Property(x => x.UserAgent).HasMaxLength(256);
        session.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).HasConstraintName("FK_AuthSessions_AspNetUsers_UserId");
        session.Check("CK_AuthSessions_Revocation",
            "(RevokedAtUtc IS NULL AND RevokedReason IS NULL) OR (RevokedAtUtc IS NOT NULL AND RevokedReason IS NOT NULL)");
        session.Check("CK_AuthSessions_RevokedReason",
            "RevokedReason IN ('Logout', 'TokenReuse', 'PasswordChanged', 'PasswordReset', 'Deactivated')");
        session.HasIndex(x => x.UserId).HasDatabaseName("IX_AuthSessions_UserId_Active").HasFilter("RevokedAtUtc IS NULL");
        session.HasIndex(x => x.AbsoluteExpiresAtUtc).HasDatabaseName("IX_AuthSessions_AbsoluteExpiresAtUtc");
    }
}

internal sealed class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> token)
    {
        token.ToTable("RefreshTokens");
        token.Property(x => x.TokenHash).HasColumnType("binary(32)");
        token.Property(x => x.IssuedAtUtc).DefaultUtcNow("RefreshTokens", "IssuedAtUtc");
        token.HasOne<AuthSession>().WithMany().HasForeignKey(x => x.SessionId).HasConstraintName("FK_RefreshTokens_AuthSessions_SessionId");
        token.HasIndex(x => x.TokenHash).IsUnique().HasDatabaseName("UQ_RefreshTokens_TokenHash");
        token.Check("CK_RefreshTokens_Expiry", "ExpiresAtUtc > IssuedAtUtc");
        token.HasIndex(x => x.SessionId, "IX_RefreshTokens_SessionId");
        // At most one usable refresh token per session.
        token.HasIndex(x => x.SessionId, "UX_RefreshTokens_OneUnconsumed").IsUnique().HasFilter("ConsumedAtUtc IS NULL");
    }
}
