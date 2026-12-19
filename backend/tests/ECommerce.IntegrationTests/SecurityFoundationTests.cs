using System.Net;

namespace ECommerce.IntegrationTests;

public class SecurityFoundationTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Responses_carry_the_security_headers()
    {
        await using var api = new ApiFactory(database.ConnectionString);

        var response = await api.CreateHttpsClient().GetAsync("/api/v1/health", Token);

        string Header(string name) => response.Headers.GetValues(name).Single();
        Assert.Equal("nosniff", Header("X-Content-Type-Options"));
        Assert.Equal("strict-origin-when-cross-origin", Header("Referrer-Policy"));
        Assert.Contains("frame-ancestors 'none'", Header("Content-Security-Policy"));
        Assert.Contains("camera=()", Header("Permissions-Policy"));
        Assert.False(response.Headers.Contains("Server"));
    }

    [Theory]
    [InlineData("abc-123_DEF.456", true)]
    [InlineData("short", false)]
    [InlineData("has spaces and <tags>", false)]
    public async Task Only_a_safe_correlation_id_is_echoed(string supplied, bool echoed)
    {
        await using var api = new ApiFactory(database.ConnectionString);
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/health");
        request.Headers.TryAddWithoutValidation("X-Correlation-Id", supplied);

        var response = await api.CreateHttpsClient().SendAsync(request, Token);

        var returned = response.Headers.GetValues("X-Correlation-Id").Single();
        Assert.Equal(echoed, returned == supplied);
    }

    [Theory]
    [InlineData("Development", "http://localhost:4200", true)]
    [InlineData("Development", "https://evil.example", false)]
    [InlineData("Testing", "http://localhost:4200", false)]
    public async Task Cross_origin_access_is_limited_to_the_development_origin(string environment, string origin, bool allowed)
    {
        await using var api = new ApiFactory(database.ConnectionString, environment);
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/v1/health");
        request.Headers.Add("Origin", origin);

        var response = await api.CreateHttpsClient().SendAsync(request, Token);

        Assert.Equal(allowed, response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Theory]
    [InlineData("Development", HttpStatusCode.OK)]
    [InlineData("Production", HttpStatusCode.NotFound)]
    public async Task Api_description_is_served_only_in_development(string environment, HttpStatusCode expected)
    {
        // The sandbox gateway must be off in Production (the application refuses to start otherwise), so the test says so.
        await using var api = new ApiFactory(database.ConnectionString, environment,
            settings: new() { ["Payments:SimulatorEnabled"] = (environment != "Production").ToString().ToLowerInvariant() });

        var response = await api.CreateHttpsClient().GetAsync("/openapi/v1.json", Token);

        Assert.Equal(expected, response.StatusCode);
    }

    [Fact]
    public async Task Pictures_have_a_limit_of_their_own_and_leave_the_general_one_as_it_was()
    {
        await using var api = new ApiFactory(database.ConnectionString);
        var client = api.CreateHttpsClient();
        // No such picture: the limiter counts the request all the same.
        const string picture = "/api/v1/media/00000000000000000000000000000000.webp";

        async Task<HttpStatusCode> Status(string path) => (await client.GetAsync(path, Token)).StatusCode;

        for (var i = 0; i < 1200; i++)
        {
            Assert.Equal(HttpStatusCode.NotFound, await Status(i % 2 == 0 ? picture : picture + "?w=320"));
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, await Status(picture));
        // The general limit is still 300, and none of the pictures counted against it.
        for (var i = 0; i < 300; i++)
        {
            Assert.Equal(HttpStatusCode.OK, await Status("/api/v1/health"));
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, await Status("/api/v1/health"));
    }

    [Fact]
    public async Task Requests_over_the_limit_get_429_with_retry_after_while_probes_stay_open()
    {
        await using var api = new ApiFactory(
            database.ConnectionString,
            settings: new() { ["RateLimiting:PermitsPerMinute"] = "2" });
        var client = api.CreateHttpsClient();

        await client.GetAsync("/api/v1/health", Token);
        await client.GetAsync("/api/v1/health", Token);
        var limited = await client.GetAsync("/api/v1/health", Token);
        var probe = await client.GetAsync("/health/live", Token);

        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        Assert.NotNull(limited.Headers.RetryAfter);
        Assert.Contains("\"code\":\"rate_limited\"", await limited.Content.ReadAsStringAsync(Token));
        Assert.Equal(HttpStatusCode.OK, probe.StatusCode);
    }
}
