using System.Net;
using System.Text;
using ECommerce.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.IntegrationTests;

public class SessionTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static async Task<AuthSession> SessionOfAsync(AuthHarness app, string email)
    {
        await using var db = app.Db();
        var userId = await db.Users.Where(u => u.Email == email).Select(u => u.Id).SingleAsync(Token);
        return await db.AuthSessions.AsNoTracking().Where(s => s.UserId == userId).OrderBy(s => s.CreatedAtUtc).FirstAsync(Token);
    }

    [Fact]
    public async Task Without_a_token_the_caller_is_unauthenticated()
    {
        await using var app = new AuthHarness(database);

        var reply = await app.SendAsync(HttpMethod.Get, "me");

        Assert.Equal(HttpStatusCode.Unauthorized, reply.Status);
        Assert.Equal("unauthenticated", reply.Code);
    }

    [Fact]
    public async Task A_tampered_or_foreign_token_is_refused()
    {
        await using var app = new AuthHarness(database);
        await using var other = new AuthHarness(database); // A different signing key.
        var account = await app.NewCustomerAsync();
        var parts = account.AccessToken.Split('.');
        var payload = Encoding.UTF8.GetString(System.Buffers.Text.Base64Url.DecodeFromChars(parts[1]));
        var forged = System.Buffers.Text.Base64Url.EncodeToString(
            Encoding.UTF8.GetBytes(payload.Replace("\"Customer\"", "\"Admin\"")));
        var unsigned = System.Buffers.Text.Base64Url.EncodeToString(Encoding.UTF8.GetBytes("""{"alg":"none","typ":"JWT"}"""));

        Assert.NotEqual(parts[1], forged);
        foreach (var token in new[] { $"{parts[0]}.{forged}.{parts[2]}", $"{unsigned}.{forged}.", "not-a-token" })
        {
            var reply = await app.SendAsync(HttpMethod.Get, "admin/test-probe", bearer: token);
            Assert.Equal(HttpStatusCode.Unauthorized, reply.Status);
        }

        Assert.Equal(HttpStatusCode.Unauthorized, (await other.MeAsync(account.AccessToken)).Status);
    }

    [Fact]
    public async Task An_access_token_expires_after_ten_minutes_and_refreshing_gives_a_working_one()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();

        app.Api.Clock.Advance(TimeSpan.FromMinutes(9));
        var stillValid = await app.MeAsync(account.AccessToken);
        app.Api.Clock.Advance(TimeSpan.FromMinutes(2));
        var expired = await app.MeAsync(account.AccessToken);
        var refreshed = await app.RefreshAsync(account.RefreshToken);

        Assert.Equal(HttpStatusCode.OK, stillValid.Status);
        Assert.Equal(HttpStatusCode.Unauthorized, expired.Status);
        Assert.Equal(HttpStatusCode.OK, refreshed.Status);
        Assert.Equal(HttpStatusCode.OK, (await app.MeAsync(refreshed.AccessToken)).Status);
    }

    [Fact]
    public async Task Refreshing_replaces_the_token_and_keeps_the_session()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();

        var first = await app.RefreshAsync(account.RefreshToken);
        var second = await app.RefreshAsync(first.RefreshToken);

        Assert.Equal(HttpStatusCode.OK, first.Status);
        Assert.Equal(HttpStatusCode.OK, second.Status);
        Assert.Equal(3, new[] { account.RefreshToken, first.RefreshToken, second.RefreshToken }.Distinct().Count());
        var session = await SessionOfAsync(app, account.Email);
        await using var db = app.Db();
        var tokens = await db.RefreshTokens.Where(t => t.SessionId == session.Id).ToListAsync(Token);
        Assert.Equal(3, tokens.Count);
        Assert.Single(tokens, t => t.ConsumedAtUtc == null);
    }

    [Fact]
    public async Task Reusing_a_token_within_ten_seconds_issues_nothing_and_revokes_nothing()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        var rotated = await app.RefreshAsync(account.RefreshToken);

        var again = await app.RefreshAsync(account.RefreshToken);

        Assert.Equal(HttpStatusCode.Conflict, again.Status);
        Assert.Equal("refresh_superseded", again.Code);
        Assert.Null(again.SetCookie);
        Assert.Equal(HttpStatusCode.OK, (await app.RefreshAsync(rotated.RefreshToken)).Status);
    }

    [Fact]
    public async Task Replaying_an_old_token_revokes_the_whole_session()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        var rotated = await app.RefreshAsync(account.RefreshToken);
        app.Api.Clock.Advance(TimeSpan.FromSeconds(11));

        var replay = await app.RefreshAsync(account.RefreshToken);

        Assert.Equal(HttpStatusCode.Unauthorized, replay.Status);
        Assert.Equal("session_expired", replay.Code);
        var session = await SessionOfAsync(app, account.Email);
        Assert.Equal(SessionRevocationReason.TokenReuse, session.RevokedReason);
        Assert.Equal("session_expired", (await app.RefreshAsync(rotated.RefreshToken)).Code);
        Assert.Equal("session_expired", (await app.MeAsync(rotated.AccessToken)).Code);
        await using var db = app.Db();
        Assert.True(await db.AuditLogEntries.AnyAsync(
            e => e.Action == "security.refresh_token_reuse" && e.TargetId == session.UserId.ToString(), Token));
    }

    [Fact]
    public async Task Parallel_refreshes_produce_exactly_one_new_token()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();

        var replies = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => app.RefreshAsync(account.RefreshToken)));

        var winner = Assert.Single(replies, r => r.Status == HttpStatusCode.OK);
        Assert.All(replies.Where(r => r != winner), r => Assert.Equal("refresh_superseded", r.Code));
        Assert.Null((await SessionOfAsync(app, account.Email)).RevokedAtUtc);
        Assert.Equal(HttpStatusCode.OK, (await app.RefreshAsync(winner.RefreshToken)).Status);
    }

    [Theory]
    [InlineData(false, 7 * 24, 30 * 24)]
    [InlineData(true, 8, 24)]
    public async Task A_session_ends_when_idle_too_long(bool admin, int idleHours, int absoluteHours)
    {
        await using var app = new AuthHarness(database);
        var account = admin ? await app.NewAdminAsync() : await app.NewCustomerAsync();
        var session = await SessionOfAsync(app, account.Email);
        Assert.Equal(TimeSpan.FromHours(absoluteHours), session.AbsoluteExpiresAtUtc - session.CreatedAtUtc);

        app.Api.Clock.Advance(TimeSpan.FromHours(idleHours) - TimeSpan.FromMinutes(5));
        var inTime = await app.RefreshAsync(account.RefreshToken);
        app.Api.Clock.Advance(TimeSpan.FromHours(idleHours) + TimeSpan.FromMinutes(5));
        var tooLate = await app.RefreshAsync(inTime.RefreshToken);

        Assert.Equal(HttpStatusCode.OK, inTime.Status);
        Assert.Equal("session_expired", tooLate.Code);
    }

    [Theory]
    [InlineData(false, 6 * 24, 30 * 24)]
    [InlineData(true, 7, 24)]
    public async Task A_session_ends_at_its_absolute_limit_however_active(bool admin, int stepHours, int absoluteHours)
    {
        await using var app = new AuthHarness(database);
        var account = admin ? await app.NewAdminAsync() : await app.NewCustomerAsync();
        var cookie = account.RefreshToken;
        var elapsed = 0;
        while (elapsed + stepHours < absoluteHours)
        {
            app.Api.Clock.Advance(TimeSpan.FromHours(stepHours));
            elapsed += stepHours;
            var reply = await app.RefreshAsync(cookie);
            Assert.Equal(HttpStatusCode.OK, reply.Status);
            cookie = reply.RefreshToken;
        }

        app.Api.Clock.Advance(TimeSpan.FromHours(absoluteHours - elapsed) + TimeSpan.FromMinutes(1));

        Assert.Equal("session_expired", (await app.RefreshAsync(cookie)).Code);
    }

    [Fact]
    public async Task Sign_out_ends_this_session_at_once_and_leaves_other_devices_signed_in()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        var otherDevice = await app.LoginAsync(account.Email);

        var reply = await app.SendAsync(HttpMethod.Post, "auth/logout", cookie: account.RefreshToken);

        Assert.Equal(HttpStatusCode.NoContent, reply.Status);
        Assert.Contains("expires=Thu, 01 Jan 1970", reply.SetCookie);
        Assert.Equal("session_expired", (await app.MeAsync(account.AccessToken)).Code);
        Assert.Equal("session_expired", (await app.RefreshAsync(account.RefreshToken)).Code);
        Assert.Equal(HttpStatusCode.OK, (await app.MeAsync(otherDevice.AccessToken)).Status);
    }

    [Fact]
    public async Task Sessions_that_ended_over_thirty_days_ago_are_deleted_with_their_tokens()
    {
        await using var app = new AuthHarness(database);
        var old = await app.NewCustomerAsync();
        var recent = await app.NewCustomerAsync();
        var live = await app.NewCustomerAsync();
        var token = TestContext.Current.CancellationToken;

        // Only these accounts' sessions are moved into the past: the database is shared with other tests.
        async Task<Guid> EndedDaysAgo(Account account, int days)
        {
            await using var context = app.Db();
            var session = await context.AuthSessions.SingleAsync(
                s => context.Users.Any(u => u.Id == s.UserId && u.Email == account.Email), token);
            if (days > 0)
            {
                session.CreatedAtUtc = DateTime.UtcNow.AddDays(-days - 30);
                session.AbsoluteExpiresAtUtc = DateTime.UtcNow.AddDays(-days);
                await context.SaveChangesAsync(token);
            }

            return session.Id;
        }

        var oldId = await EndedDaysAgo(old, 31);
        var recentId = await EndedDaysAgo(recent, 29);
        var liveId = await EndedDaysAgo(live, 0);

        await app.Api.Services.GetRequiredService<SessionCleanupService>().PurgeAsync(token);

        await using var db = app.Db();
        Assert.False(await db.AuthSessions.AnyAsync(s => s.Id == oldId, token));
        Assert.False(await db.RefreshTokens.AnyAsync(t => t.SessionId == oldId, token));
        Assert.True(await db.AuthSessions.AnyAsync(s => s.Id == recentId, token));
        Assert.True(await db.AuthSessions.AnyAsync(s => s.Id == liveId, token));
        Assert.Equal(HttpStatusCode.OK, (await app.MeAsync(live.AccessToken)).Status);
    }

    [Fact]
    public async Task Sign_out_succeeds_when_already_signed_out()
    {
        await using var app = new AuthHarness(database);

        Assert.Equal(HttpStatusCode.NoContent, (await app.SendAsync(HttpMethod.Post, "auth/logout")).Status);
        Assert.Equal(HttpStatusCode.NoContent, (await app.SendAsync(HttpMethod.Post, "auth/logout", cookie: "unknown")).Status);
    }

    [Fact]
    public async Task Deactivation_takes_effect_on_the_very_next_request()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        Assert.Equal(HttpStatusCode.OK, (await app.MeAsync(account.AccessToken)).Status);

        await using (var db = app.Db())
        {
            await db.Users.Where(u => u.Email == account.Email)
                .ExecuteUpdateAsync(set => set.SetProperty(u => u.IsActive, false), Token);
        }

        Assert.Equal("session_expired", (await app.MeAsync(account.AccessToken)).Code);
        Assert.Equal("session_expired", (await app.RefreshAsync(account.RefreshToken)).Code);
    }

    [Theory]
    [InlineData("auth/register")]
    [InlineData("auth/login")]
    [InlineData("auth/refresh")]
    [InlineData("auth/logout")]
    public async Task Cookie_endpoints_require_the_CSRF_header_and_our_own_origin(string path)
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        var body = path switch
        {
            "auth/register" => new { fullName = "X", email = AuthHarness.NewEmail(), password = AuthHarness.Password },
            "auth/login" => (object)new { email = account.Email, password = account.Password },
            _ => null,
        };

        var noHeader = await app.SendAsync(HttpMethod.Post, path, body, cookie: account.RefreshToken, csrf: false);
        var foreign = await app.SendAsync(HttpMethod.Post, path, body, cookie: account.RefreshToken, origin: "https://evil.example");

        foreach (var reply in new[] { noHeader, foreign })
        {
            Assert.Equal(HttpStatusCode.Forbidden, reply.Status);
            Assert.Equal("csrf_rejected", reply.Code);
            Assert.Null(reply.SetCookie);
        }

        // The refused calls consumed and revoked nothing.
        var genuine = await app.SendAsync(HttpMethod.Post, "auth/refresh", cookie: account.RefreshToken, origin: ApiFactory.Origin);
        Assert.Equal(HttpStatusCode.OK, genuine.Status);
    }
}
