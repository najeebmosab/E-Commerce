using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using ECommerce.Infrastructure.Identity;
using ECommerce.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.IntegrationTests;

/// <summary>A response with its parts picked out. Cookies are handled by hand, to see exactly what is sent.</summary>
public sealed record Reply(HttpStatusCode Status, string Body, string? SetCookie, HttpResponseMessage Message)
{
    public JsonElement Json => JsonDocument.Parse(Body).RootElement;
    public string? Code => Body.Length > 0 && Json.TryGetProperty("code", out var code) ? code.GetString() : null;
    public string AccessToken => Json.GetProperty("accessToken").GetString()!;

    /// <summary>The refresh token from Set-Cookie.</summary>
    public string RefreshToken => Regex.Match(SetCookie ?? "", "__Secure-rt=([^;]+)").Groups[1].Value;
}

public sealed record Account(string Email, string Password, string AccessToken, string RefreshToken);

internal sealed class AuthHarness : IAsyncDisposable
{
    public const string Password = "correct horse battery staple";

    public AuthHarness(
        TestDatabase database, Dictionary<string, string>? settings = null, Action<IServiceCollection>? configureServices = null)
    {
        Database = database;
        Api = new ApiFactory(database.ConnectionString, settings: settings, configureServices: configureServices);
        Client = Api.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri(ApiFactory.Origin),
            HandleCookies = false,
        });
    }

    public TestDatabase Database { get; }
    public ApiFactory Api { get; }
    public HttpClient Client { get; }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    public static string NewEmail() => $"user-{Guid.NewGuid():N}@example.com";

    public async Task<Reply> SendAsync(
        HttpMethod method, string path, object? body = null, string? bearer = null, string? cookie = null,
        bool csrf = true, string? origin = null, string? language = null, Dictionary<string, string>? headers = null)
    {
        var request = new HttpRequestMessage(method, "/api/v1/" + path);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        if (bearer is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
        }

        if (cookie is not null)
        {
            request.Headers.Add("Cookie", "__Secure-rt=" + cookie);
        }

        if (csrf)
        {
            request.Headers.Add("X-CSRF", "1");
        }

        if (language is not null)
        {
            request.Headers.Add("Accept-Language", language);
        }

        if (origin is not null)
        {
            request.Headers.Add("Origin", origin);
        }

        foreach (var (name, value) in headers ?? [])
        {
            request.Headers.Add(name, value);
        }

        var response = await Client.SendAsync(request, Token);
        var setCookie = response.Headers.TryGetValues("Set-Cookie", out var values) ? string.Join('\n', values) : null;
        return new Reply(response.StatusCode, await response.Content.ReadAsStringAsync(Token), setCookie, response);
    }

    public Task<Reply> RegisterAsync(string email, string password = Password, string fullName = "Test Customer") =>
        SendAsync(HttpMethod.Post, "auth/register", new { fullName, email, password });

    public Task<Reply> LoginAsync(string email, string password = Password) =>
        SendAsync(HttpMethod.Post, "auth/login", new { email, password });

    public Task<Reply> RefreshAsync(string cookie) => SendAsync(HttpMethod.Post, "auth/refresh", cookie: cookie);

    public Task<Reply> MeAsync(string accessToken) => SendAsync(HttpMethod.Get, "me", bearer: accessToken);

    /// <summary>Every account this harness made, so that a test can act on its own orders only.</summary>
    public ConcurrentBag<string> Emails { get; } = [];

    public async Task<Account> NewCustomerAsync()
    {
        var email = NewEmail();
        Emails.Add(email);
        var reply = await RegisterAsync(email);
        Assert.Equal(HttpStatusCode.Created, reply.Status);
        return new Account(email, Password, reply.AccessToken, reply.RefreshToken);
    }

    /// <summary>Administrators cannot register, so the test creates one directly.</summary>
    public async Task<Account> NewAdminAsync()
    {
        var email = NewEmail();
        Emails.Add(email);
        await WithUsersAsync(async users =>
        {
            var user = new ApplicationUser { UserName = email, Email = email, FullName = "Test Admin", CreatedAtUtc = DateTime.UtcNow };
            Assert.True((await users.CreateAsync(user, Password)).Succeeded);
            Assert.True((await users.AddToRoleAsync(user, RoleNames.Admin)).Succeeded);
        });
        var reply = await LoginAsync(email);
        Assert.Equal(HttpStatusCode.OK, reply.Status);
        return new Account(email, Password, reply.AccessToken, reply.RefreshToken);
    }

    public async Task WithUsersAsync(Func<UserManager<ApplicationUser>, Task> work)
    {
        await using var scope = Api.Services.CreateAsyncScope();
        await work(scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>());
    }

    public AppDbContext Db() => Database.CreateContext();

    /// <summary>Waits for the background mailer and returns the reset link's token.</summary>
    public async Task<string> ResetTokenFromMailAsync(string email)
    {
        for (var i = 0; i < 100; i++)
        {
            foreach (var file in MailFiles())
            {
                var text = await File.ReadAllTextAsync(file, Token);
                if (text.Contains($"To: {email}\r\n", StringComparison.Ordinal))
                {
                    return Regex.Match(text, "token=([A-Za-z0-9_-]+)").Groups[1].Value;
                }
            }

            await Task.Delay(100, Token);
        }

        throw new InvalidOperationException("No reset message arrived.");
    }

    public string[] MailFiles() => Directory.Exists(Api.MailFolder) ? Directory.GetFiles(Api.MailFolder, "*.eml") : [];

    public async ValueTask DisposeAsync()
    {
        Client.Dispose();
        await Api.DisposeAsync();
    }
}
