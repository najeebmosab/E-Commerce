using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Data.SqlClient;

namespace ECommerce.IntegrationTests;

public class HealthTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private string MissingDatabase => new SqlConnectionStringBuilder(database.ConnectionString)
    {
        InitialCatalog = "ECommerce_Test_does_not_exist",
        ConnectTimeout = 3,
    }.ConnectionString;

    [Fact]
    public async Task Api_health_is_healthy_with_a_migrated_database()
    {
        await using var api = new ApiFactory(database.ConnectionString);

        var response = await api.CreateHttpsClient().GetAsync("/api/v1/health", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(Token);
        Assert.Equal("Healthy", body.GetProperty("status").GetString());
        Assert.Single(body.EnumerateObject());
    }

    [Theory]
    [InlineData("/health/live")]
    [InlineData("/health/ready")]
    public async Task Probes_succeed_with_a_migrated_database(string path)
    {
        await using var api = new ApiFactory(database.ConnectionString);

        var response = await api.CreateHttpsClient().GetAsync(path, Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Without_a_database_the_app_is_alive_but_not_ready_and_says_nothing_more()
    {
        await using var api = new ApiFactory(MissingDatabase);
        var client = api.CreateHttpsClient();

        var live = await client.GetAsync("/health/live", Token);
        var ready = await client.GetAsync("/health/ready", Token);
        var health = await client.GetAsync("/api/v1/health", Token);

        Assert.Equal(HttpStatusCode.OK, live.StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, ready.StatusCode);
        Assert.Equal("Unhealthy", await ready.Content.ReadAsStringAsync(Token));
        Assert.Equal(HttpStatusCode.ServiceUnavailable, health.StatusCode);
        Assert.Equal("""{"status":"Unhealthy"}""", await health.Content.ReadAsStringAsync(Token));
    }
}
