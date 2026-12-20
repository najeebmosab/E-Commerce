using ECommerce.Infrastructure.Payments;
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

    public string GatewaySecret { get; } = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));

    /// <summary>Every notification the simulated gateway sent, as it was signed.</summary>
    public ConcurrentQueue<SentNotification> Sent { get; } = new();

    /// <summary>A throwaway key, new for every host.</summary>
    private readonly string _signingKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    /// <summary>Per-endpoint limits are out of the way unless a test sets one.</summary>
    private static readonly string[] LimitedPolicies =
    [
        RateLimitPolicies.Register, RateLimitPolicies.Login, RateLimitPolicies.Refresh,
        RateLimitPolicies.ForgotPassword, RateLimitPolicies.ResetPassword, RateLimitPolicies.ChangePassword,
        RateLimitPolicies.Upload, RateLimitPolicies.CartPreview, RateLimitPolicies.Quote, RateLimitPolicies.PlaceOrder,
        RateLimitPolicies.PaymentAttempt, RateLimitPolicies.PaymentSimulate, RateLimitPolicies.PaymentWebhook,
    ];

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(environment);
        builder.UseSetting("ConnectionStrings:Default", connectionString);
        builder.UseSetting("Email:Folder", MailFolder);
        builder.UseSetting("Storage:Folder", MediaFolder);
        // The sweep is run by the tests that need it, not by the clock.
        builder.UseSetting("Orders:ExpirySweepSeconds", "86400");
        // Order e-mails are written by the tests themselves, one customer at a time (tests share a database).
        builder.UseSetting("Email:OutboxSweepSeconds", "86400");
        // A throwaway secret for the sandbox gateway; the development one lives in user secrets and is never read here.
        builder.UseSetting("Payments:GatewaySecret", GatewaySecret);
        builder.UseSetting("Payments:SimulatorEnabled", "true");
        builder.UseSetting("Payments:SimulatedDelaySeconds", "0");
        // The dashboard summary cache is off unless a test turns it on (the figures tests change data and read it again).
        builder.UseSetting("Dashboard:CacheSeconds", "0");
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
            services.AddSingleton<INotificationSender>(new TestServerSender(CreateClient, Sent));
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

public sealed record SentNotification(string Json, long Timestamp, string Signature);

/// <summary>Delivers the gateway's notification to the test host instead of a public address.</summary>
internal sealed class TestServerSender(Func<HttpClient> client, ConcurrentQueue<SentNotification> sent) : INotificationSender
{
    public async Task SendAsync(string json, long timestamp, string signature, CancellationToken cancellationToken)
    {
        sent.Enqueue(new SentNotification(json, timestamp, signature));
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/payments/notifications")
        {
            Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
        };
        request.Headers.Add(PaymentSignature.TimestampHeader, timestamp.ToString(System.Globalization.CultureInfo.InvariantCulture));
        request.Headers.Add(PaymentSignature.SignatureHeader, signature);
        using var response = await client().SendAsync(request, cancellationToken);
        response.EnsureSuccessStatusCode();
    }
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
