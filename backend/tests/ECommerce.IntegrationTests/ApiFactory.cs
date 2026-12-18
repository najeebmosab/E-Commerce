using System.Collections.Concurrent;
using System.Security.Cryptography;
using ECommerce.Api.Authentication;
using ECommerce.Api.Middleware;
using ECommerce.Infrastructure;
using ECommerce.Infrastructure.Identity;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace ECommerce.IntegrationTests;

internal sealed class ApiFactory(
    string connectionString,
    string environment = "Testing",
    Dictionary<string, string>? settings = null,
    Action<IServiceCollection>? configureServices = null) : WebApplicationFactory<Program>
{
    public const string Origin = "https://localhost";

    /// <summary>Lets a test move time forward.</summary>
    public TestClock Clock { get; } = new();

    /// <summary>Everything the application logged.</summary>
    public ConcurrentQueue<string> Logs { get; } = new();

    public string MailFolder { get; } = Path.Combine(Path.GetTempPath(), "ecommerce-test-mail", Guid.NewGuid().ToString("N"));

    public string MediaFolder { get; } = Path.Combine(Path.GetTempPath(), "ecommerce-test-media", Guid.NewGuid().ToString("N"));

    /// <summary>A throwaway key, new for every host.</summary>
    private readonly string _signingKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    /// <summary>Per-endpoint limits are out of the way unless a test sets one.</summary>
    private static readonly string[] LimitedPolicies =
    [
        RateLimitPolicies.Register, RateLimitPolicies.Login, RateLimitPolicies.Refresh,
        RateLimitPolicies.ForgotPassword, RateLimitPolicies.ResetPassword, RateLimitPolicies.ChangePassword,
        RateLimitPolicies.Upload, RateLimitPolicies.CartPreview, RateLimitPolicies.Quote, RateLimitPolicies.PlaceOrder,
    ];

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.UseSetting("ConnectionStrings:Default", connectionString);
        builder.UseSetting("Email:Folder", MailFolder);
        builder.UseSetting("Storage:Folder", MediaFolder);
        foreach (var policy in LimitedPolicies)
        {
            builder.UseSetting($"RateLimiting:Policies:{policy}", "10000");
        }

        foreach (var (key, value) in settings ?? [])
        {
            builder.UseSetting(key, value);
        }

        builder.ConfigureTestServices(services =>
        {
            // Overrides anything from user secrets: tests must never reach the development database.
            services.PostConfigure<DatabaseOptions>(options => options.ConnectionString = connectionString);
            services.PostConfigure<JwtOptions>(options => options.SigningKey = _signingKey);
            services.PostConfigure<AccountOptions>(options =>
            {
                options.PublicBaseUrl = Origin;
                if (settings?.TryGetValue("Auth:ResetTokenLifetime", out var lifetime) == true)
                {
                    options.ResetTokenLifetime = TimeSpan.Parse(lifetime, System.Globalization.CultureInfo.InvariantCulture);
                }
            });
            services.AddSingleton<TimeProvider>(Clock);
            services.AddSingleton<ILoggerProvider>(new CapturingLoggerProvider(Logs));
            services.AddControllers().AddApplicationPart(typeof(ProbeController).Assembly);
            configureServices?.Invoke(services);
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing && Directory.Exists(MailFolder))
        {
            Directory.Delete(MailFolder, recursive: true);
        }

        if (disposing && Directory.Exists(MediaFolder))
        {
            Directory.Delete(MediaFolder, recursive: true);
        }
    }

    public HttpClient CreateHttpsClient() =>
        CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri(Origin) });
}

public sealed class TestClock : TimeProvider
{
    private TimeSpan _offset;

    public override DateTimeOffset GetUtcNow() => base.GetUtcNow() + _offset;

    public void Advance(TimeSpan by) => _offset += by;
}

internal sealed class CapturingLoggerProvider(ConcurrentQueue<string> entries) : ILoggerProvider
{
    public ILogger CreateLogger(string categoryName) => new Capture(entries);

    public void Dispose()
    {
    }

    private sealed class Capture(ConcurrentQueue<string> entries) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            entries.Enqueue(formatter(state, exception) + exception);
    }
}
