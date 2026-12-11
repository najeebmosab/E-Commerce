using System.Buffers.Text;
using System.Net;
using System.Text;
using ECommerce.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.IntegrationTests;

public class PasswordTests(TestDatabase database)
{
    private const string NewPassword = "an entirely different passphrase";
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static Task<Reply> ForgotAsync(AuthHarness app, string email) =>
        app.SendAsync(HttpMethod.Post, "auth/forgot-password", new { email }, csrf: false);

    private static Task<Reply> ResetAsync(AuthHarness app, string email, string token, string newPassword = NewPassword) =>
        app.SendAsync(HttpMethod.Post, "auth/reset-password", new { email, token, newPassword }, csrf: false);

    [Fact]
    public async Task Forgot_password_answers_the_same_and_writes_mail_only_for_a_real_account()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();

        var unknown = await ForgotAsync(app, AuthHarness.NewEmail());
        var known = await ForgotAsync(app, account.Email);
        await app.ResetTokenFromMailAsync(account.Email);

        Assert.Equal(HttpStatusCode.Accepted, unknown.Status);
        Assert.Equal(HttpStatusCode.Accepted, known.Status);
        Assert.Equal(unknown.Body, known.Body);
        // The queue is processed in order, so the unknown address has been handled too.
        var mail = await File.ReadAllTextAsync(Assert.Single(app.MailFiles()), Token);
        Assert.Contains($"{ApiFactory.Origin}/reset-password?email=", mail);
    }

    [Fact]
    public async Task A_reset_changes_the_password_ends_every_session_and_the_link_works_once()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        var otherDevice = await app.LoginAsync(account.Email);
        await ForgotAsync(app, account.Email);
        var token = await app.ResetTokenFromMailAsync(account.Email);

        var reset = await ResetAsync(app, account.Email, token);
        var replay = await ResetAsync(app, account.Email, token, "yet another passphrase");

        Assert.Equal(HttpStatusCode.NoContent, reset.Status);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, replay.Status);
        Assert.Equal("reset_token_invalid", replay.Code);
        Assert.Equal("session_expired", (await app.MeAsync(account.AccessToken)).Code);
        Assert.Equal("session_expired", (await app.MeAsync(otherDevice.AccessToken)).Code);
        Assert.Equal("session_expired", (await app.RefreshAsync(account.RefreshToken)).Code);
        Assert.Equal("invalid_credentials", (await app.LoginAsync(account.Email)).Code);
        Assert.Equal(HttpStatusCode.OK, (await app.LoginAsync(account.Email, NewPassword)).Status);
        await using var db = app.Db();
        var userId = await db.Users.Where(u => u.Email == account.Email).Select(u => u.Id).SingleAsync(Token);
        Assert.Equal(2, await db.AuthSessions.CountAsync(
            s => s.UserId == userId && s.RevokedReason == SessionRevocationReason.PasswordReset, Token));
    }

    [Fact]
    public async Task A_reset_link_expires()
    {
        await using var app = new AuthHarness(database, new() { ["Auth:ResetTokenLifetime"] = "00:00:01" });
        var account = await app.NewCustomerAsync();
        await ForgotAsync(app, account.Email);
        var token = await app.ResetTokenFromMailAsync(account.Email);
        await Task.Delay(TimeSpan.FromSeconds(2), Token);

        var reply = await ResetAsync(app, account.Email, token);

        Assert.Equal("reset_token_invalid", reply.Code);
        Assert.Equal(HttpStatusCode.OK, (await app.LoginAsync(account.Email)).Status);
    }

    [Fact]
    public async Task A_token_works_only_for_its_account_and_purpose()
    {
        await using var app = new AuthHarness(database);
        var owner = await app.NewCustomerAsync();
        var victim = await app.NewCustomerAsync();
        await ForgotAsync(app, owner.Email);
        var ownersToken = await app.ResetTokenFromMailAsync(owner.Email);
        var confirmationToken = "";
        await app.WithUsersAsync(async users =>
        {
            var user = await users.FindByEmailAsync(owner.Email);
            confirmationToken = Base64Url.EncodeToString(
                Encoding.UTF8.GetBytes(await users.GenerateEmailConfirmationTokenAsync(user!)));
        });

        Assert.Equal("reset_token_invalid", (await ResetAsync(app, victim.Email, ownersToken)).Code);
        Assert.Equal("reset_token_invalid", (await ResetAsync(app, owner.Email, confirmationToken)).Code);
        Assert.Equal("reset_token_invalid", (await ResetAsync(app, owner.Email, "!!not-base64!!")).Code);
        Assert.Equal("reset_token_invalid", (await ResetAsync(app, AuthHarness.NewEmail(), ownersToken)).Code);
        Assert.Equal(HttpStatusCode.OK, (await app.LoginAsync(victim.Email)).Status);
    }

    [Fact]
    public async Task A_refused_password_leaves_the_link_usable()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        await ForgotAsync(app, account.Email);
        var token = await app.ResetTokenFromMailAsync(account.Email);

        var weak = await ResetAsync(app, account.Email, token, "password1");
        var strong = await ResetAsync(app, account.Email, token);

        Assert.Equal("not_allowed", weak.Json.GetProperty("errors").GetProperty("newPassword")[0].GetProperty("code").GetString());
        Assert.Equal(HttpStatusCode.NoContent, strong.Status);
    }

    [Fact]
    public async Task An_administrator_cannot_set_a_password_shorter_than_twelve_characters()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();

        var reply = await app.SendAsync(HttpMethod.Post, "me/password",
            new { currentPassword = admin.Password, newPassword = "tenletters" }, admin.AccessToken);

        var error = reply.Json.GetProperty("errors").GetProperty("newPassword")[0];
        Assert.Equal("too_short", error.GetProperty("code").GetString());
        Assert.Equal(12, error.GetProperty("params").GetProperty("min").GetInt32());
    }

    [Fact]
    public async Task Changing_the_password_needs_the_current_one_and_ends_the_other_sessions()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        var otherDevice = await app.LoginAsync(account.Email);

        var wrong = await app.SendAsync(HttpMethod.Post, "me/password",
            new { currentPassword = "not the password", newPassword = NewPassword }, account.AccessToken);
        var changed = await app.SendAsync(HttpMethod.Post, "me/password",
            new { currentPassword = account.Password, newPassword = NewPassword }, account.AccessToken);

        Assert.Equal("password_incorrect", wrong.Code);
        Assert.Equal(HttpStatusCode.NoContent, changed.Status);
        Assert.Equal(HttpStatusCode.OK, (await app.MeAsync(account.AccessToken)).Status);
        Assert.Equal("session_expired", (await app.MeAsync(otherDevice.AccessToken)).Code);
        Assert.Equal(HttpStatusCode.OK, (await app.LoginAsync(account.Email, NewPassword)).Status);
    }
}
