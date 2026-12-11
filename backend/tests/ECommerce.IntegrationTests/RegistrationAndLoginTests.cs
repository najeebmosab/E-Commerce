using System.Buffers.Binary;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using ECommerce.Infrastructure.Identity;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.IntegrationTests;

public class RegistrationAndLoginTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Registration_creates_a_customer_and_signs_them_in()
    {
        await using var app = new AuthHarness(database);
        var email = AuthHarness.NewEmail();

        var reply = await app.RegisterAsync(email);

        Assert.Equal(HttpStatusCode.Created, reply.Status);
        var user = reply.Json.GetProperty("user");
        Assert.Equal("Customer", user.GetProperty("role").GetString());
        Assert.Equal("en", user.GetProperty("language").GetString());
        Assert.Equal(HttpStatusCode.OK, (await app.MeAsync(reply.AccessToken)).Status);
    }

    [Fact]
    public async Task The_refresh_cookie_is_hidden_from_scripts_and_scoped_to_the_auth_endpoints()
    {
        await using var app = new AuthHarness(database);

        var reply = await app.RegisterAsync(AuthHarness.NewEmail());

        var cookie = reply.SetCookie!.ToLowerInvariant();
        Assert.StartsWith("__secure-rt=", cookie);
        Assert.Contains("httponly", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.Contains("path=/api/v1/auth", cookie);
        Assert.DoesNotContain(reply.RefreshToken, reply.Body);
        Assert.True(reply.Message.Headers.CacheControl!.NoStore);
    }

    [Fact]
    public async Task Password_and_refresh_token_are_stored_only_as_hashes()
    {
        await using var app = new AuthHarness(database);
        var email = AuthHarness.NewEmail();

        var reply = await app.RegisterAsync(email);

        await using var db = app.Db();
        var user = await db.Users.SingleAsync(u => u.Email == email, Token);
        Assert.DoesNotContain(AuthHarness.Password, user.PasswordHash);
        // Identity v3 format: marker, PRF (2 = HMAC-SHA512), iteration count.
        var hash = Convert.FromBase64String(user.PasswordHash!);
        Assert.Equal(0x01, hash[0]);
        Assert.Equal(2u, BinaryPrimitives.ReadUInt32BigEndian(hash.AsSpan(1)));
        Assert.Equal(210_000u, BinaryPrimitives.ReadUInt32BigEndian(hash.AsSpan(5)));

        var session = await db.AuthSessions.SingleAsync(s => s.UserId == user.Id, Token);
        var stored = await db.RefreshTokens.SingleAsync(t => t.SessionId == session.Id, Token);
        Assert.Equal(SHA256.HashData(Encoding.UTF8.GetBytes(reply.RefreshToken)), stored.TokenHash);
    }

    [Theory]
    [InlineData("أحمد الخطيب")]
    [InlineData("נועה לוי")]
    public async Task Arabic_and_Hebrew_names_are_kept_exactly(string name)
    {
        await using var app = new AuthHarness(database);

        var reply = await app.RegisterAsync(AuthHarness.NewEmail(), fullName: name);

        Assert.Equal(name, (await app.MeAsync(reply.AccessToken)).Json.GetProperty("fullName").GetString());
    }

    [Fact]
    public async Task An_email_can_register_once_whatever_its_letter_case()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();

        var again = await app.RegisterAsync(account.Email.ToUpperInvariant());

        Assert.Equal(HttpStatusCode.Conflict, again.Status);
        Assert.Equal("duplicate_email", again.Code);
        Assert.Null(again.SetCookie);
    }

    [Fact]
    public async Task Simultaneous_registrations_create_one_account()
    {
        await using var app = new AuthHarness(database);
        var email = AuthHarness.NewEmail();

        var replies = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => app.RegisterAsync(email)));

        Assert.Single(replies, r => r.Status == HttpStatusCode.Created);
        Assert.Equal(4, replies.Count(r => r.Code == "duplicate_email"));
        await using var db = app.Db();
        Assert.Equal(1, await db.Users.CountAsync(u => u.Email == email, Token));
    }

    [Theory]
    [InlineData("role", "Admin")]
    [InlineData("roles", "Admin")]
    [InlineData("isActive", "true")]
    [InlineData("id", "0199d1a0-0000-7000-8000-000000000000")]
    public async Task Registration_cannot_choose_a_role_or_any_other_protected_field(string field, string value)
    {
        await using var app = new AuthHarness(database);
        var email = AuthHarness.NewEmail();
        var body = new Dictionary<string, string>
        {
            ["fullName"] = "Mallory", ["email"] = email, ["password"] = AuthHarness.Password, [field] = value,
        };

        var reply = await app.SendAsync(HttpMethod.Post, "auth/register", body);

        Assert.Equal(HttpStatusCode.BadRequest, reply.Status);
        await using var db = app.Db();
        Assert.False(await db.Users.AnyAsync(u => u.Email == email, Token));
    }

    [Theory]
    [InlineData("short12", "too_short")]
    [InlineData("password1", "not_allowed")]
    [InlineData("PASSWORD1", "not_allowed")]
    public async Task Weak_passwords_are_refused_with_a_field_code(string password, string code)
    {
        await using var app = new AuthHarness(database);

        var reply = await app.RegisterAsync(AuthHarness.NewEmail(), password);

        Assert.Equal(HttpStatusCode.BadRequest, reply.Status);
        Assert.Equal(code, reply.Json.GetProperty("errors").GetProperty("password")[0].GetProperty("code").GetString());
    }

    [Fact]
    public async Task Invalid_fields_are_named()
    {
        await using var app = new AuthHarness(database);

        var reply = await app.SendAsync(HttpMethod.Post, "auth/register",
            new { fullName = "  ", email = "not-an-email", password = new string('x', 129) });

        var errors = reply.Json.GetProperty("errors");
        Assert.Equal("required", errors.GetProperty("fullName")[0].GetProperty("code").GetString());
        Assert.Equal("invalid_format", errors.GetProperty("email")[0].GetProperty("code").GetString());
        Assert.Equal("too_long", errors.GetProperty("password")[0].GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("", HttpStatusCode.BadRequest)]
    [InlineData("fr", HttpStatusCode.BadRequest)]
    [InlineData("EN", HttpStatusCode.BadRequest)]
    [InlineData(null, HttpStatusCode.Created)]
    [InlineData("he", HttpStatusCode.Created)]
    public async Task Registration_accepts_only_a_supported_language_or_none(string? language, HttpStatusCode expected)
    {
        await using var app = new AuthHarness(database);

        var reply = await app.SendAsync(HttpMethod.Post, "auth/register",
            new { fullName = "Test Customer", email = AuthHarness.NewEmail(), password = AuthHarness.Password, language });

        Assert.Equal(expected, reply.Status);
        if (expected == HttpStatusCode.BadRequest)
        {
            Assert.Equal("not_allowed", reply.Json.GetProperty("errors").GetProperty("language")[0].GetProperty("code").GetString());
        }
    }

    [Fact]
    public async Task Customers_and_administrators_sign_in_at_the_same_endpoint()
    {
        await using var app = new AuthHarness(database);
        var customer = await app.NewCustomerAsync();
        var admin = await app.NewAdminAsync();

        var asCustomer = await app.LoginAsync(customer.Email);
        var asAdmin = await app.LoginAsync(admin.Email);

        Assert.Equal("Customer", asCustomer.Json.GetProperty("user").GetProperty("role").GetString());
        Assert.Equal("Admin", asAdmin.Json.GetProperty("user").GetProperty("role").GetString());
    }

    [Fact]
    public async Task A_wrong_password_and_an_unknown_email_get_the_same_answer()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();

        var wrong = await app.LoginAsync(account.Email, "not the password");
        var unknown = await app.LoginAsync(AuthHarness.NewEmail());

        foreach (var reply in new[] { wrong, unknown })
        {
            Assert.Equal(HttpStatusCode.Unauthorized, reply.Status);
            Assert.Equal("invalid_credentials", reply.Code);
            Assert.Null(reply.SetCookie);
        }
    }

    [Fact]
    public async Task Five_failures_lock_the_account_until_the_lockout_ends()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        for (var i = 0; i < 5; i++)
        {
            await app.LoginAsync(account.Email, "not the password");
        }

        var whileLocked = await app.LoginAsync(account.Email);

        Assert.Equal("invalid_credentials", whileLocked.Code);
        await using var db = app.Db();
        var user = await db.Users.SingleAsync(u => u.Email == account.Email, Token);
        Assert.InRange(user.LockoutEnd!.Value - DateTimeOffset.UtcNow, TimeSpan.FromMinutes(13), TimeSpan.FromMinutes(15));
        Assert.True(await db.AuditLogEntries.AnyAsync(
            e => e.Action == "security.account_locked" && e.TargetId == user.Id.ToString(), Token));

        // As if the 15 minutes had passed.
        user.LockoutEnd = DateTimeOffset.UtcNow.AddSeconds(-1);
        await db.SaveChangesAsync(Token);
        Assert.Equal(HttpStatusCode.OK, (await app.LoginAsync(account.Email)).Status);
    }

    [Fact]
    public async Task A_deactivated_account_is_told_only_to_someone_who_knows_the_password()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();
        await using (var db = app.Db())
        {
            await db.Users.Where(u => u.Email == account.Email)
                .ExecuteUpdateAsync(set => set.SetProperty(u => u.IsActive, false), Token);
        }

        var right = await app.LoginAsync(account.Email);
        var wrong = await app.LoginAsync(account.Email, "not the password");

        Assert.Equal(HttpStatusCode.Forbidden, right.Status);
        Assert.Equal("account_deactivated", right.Code);
        Assert.Equal("invalid_credentials", wrong.Code);
    }

    [Fact]
    public async Task Responses_and_logs_carry_no_secrets_or_personal_data()
    {
        await using var app = new AuthHarness(database);
        var email = AuthHarness.NewEmail();
        var registered = await app.RegisterAsync(email);
        await app.LoginAsync(email, "a wrong password value");
        var refreshed = await app.RefreshAsync(registered.RefreshToken);
        var me = await app.MeAsync(refreshed.AccessToken);
        await app.SendAsync(HttpMethod.Post, "auth/forgot-password", new { email });
        var resetToken = await app.ResetTokenFromMailAsync(email);

        foreach (var body in new[] { registered.Body, refreshed.Body, me.Body })
        {
            Assert.DoesNotContain("passwordHash", body, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("securityStamp", body, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain(AuthHarness.Password, body);
        }

        var logs = string.Join('\n', app.Api.Logs);
        Assert.Contains("/api/v1/auth/login", logs);
        string[] secrets =
        [
            AuthHarness.Password, "a wrong password value", email, registered.AccessToken,
            registered.RefreshToken, refreshed.RefreshToken, resetToken,
        ];
        Assert.All(secrets, secret => Assert.DoesNotContain(secret, logs, StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task The_request_log_names_the_signed_in_user_by_id_only()
    {
        await using var app = new AuthHarness(database);
        var customer = await app.NewCustomerAsync();

        var me = await app.MeAsync(customer.AccessToken);

        var id = me.Json.GetProperty("id").GetString()!;
        Assert.Contains(app.Api.Logs, entry => entry.Contains("/api/v1/me responded 200") && entry.Contains($"(user {id})"));
        Assert.Contains(app.Api.Logs, entry => entry.Contains("/api/v1/auth/register") && entry.Contains("(user anonymous)"));
    }

    [Fact]
    public async Task The_first_administrator_comes_only_from_configuration_and_only_once()
    {
        var isolated = new TestDatabase();
        await isolated.InitializeAsync();
        try
        {
            var missing = await BootstrapAsync(isolated, null, null);
            var tooShort = await BootstrapAsync(isolated, "owner@example.com", "elevenchars");
            var created = await BootstrapAsync(isolated, "owner@example.com", "a long admin passphrase");
            var second = await BootstrapAsync(isolated, "intruder@example.com", "another long passphrase");

            Assert.False(missing.Succeeded);
            Assert.False(tooShort.Succeeded);
            Assert.True(created.Succeeded);
            Assert.Contains("already exists", second.Message);
            await using var db = isolated.CreateContext();
            var user = await db.Users.SingleAsync(Token);
            Assert.Equal("owner@example.com", user.Email);
            var role = await db.UserRoles.Where(r => r.UserId == user.Id)
                .Join(db.Roles, r => r.RoleId, r => r.Id, (_, r) => r.Name).SingleAsync(Token);
            Assert.Equal(RoleNames.Admin, role);
            Assert.DoesNotContain("passphrase", created.Message);
        }
        finally
        {
            await isolated.DisposeAsync();
        }
    }

    private static async Task<(bool Succeeded, string Message)> BootstrapAsync(TestDatabase db, string? email, string? password)
    {
        var settings = new Dictionary<string, string>();
        if (email is not null)
        {
            settings["Bootstrap:AdminEmail"] = email;
            settings["Bootstrap:AdminPassword"] = password!;
        }

        await using var app = new AuthHarness(db, settings);
        await using var scope = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions.CreateAsyncScope(app.Api.Services);
        var bootstrapper = Microsoft.Extensions.DependencyInjection.ServiceProviderServiceExtensions
            .GetRequiredService<AdminBootstrapper>(scope.ServiceProvider);
        return await bootstrapper.CreateFirstAdminAsync(Token);
    }
}
