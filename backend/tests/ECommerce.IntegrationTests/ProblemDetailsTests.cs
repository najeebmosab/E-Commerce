using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

namespace ECommerce.IntegrationTests;

public class ProblemDetailsTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static async Task<JsonElement> AssertProblem(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(Token);
        Assert.Equal(code, problem.GetProperty("code").GetString());
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal($"https://e-ecommerc.example/errors/{code}", problem.GetProperty("type").GetString());
        Assert.Equal(response.Headers.GetValues("X-Correlation-Id").Single(), problem.GetProperty("traceId").GetString());
        return problem;
    }

    [Fact]
    public async Task Unknown_route_is_a_not_found_problem()
    {
        await using var api = new ApiFactory(database.ConnectionString);

        var response = await api.CreateHttpsClient().GetAsync("/api/v1/nothing-here", Token);

        await AssertProblem(response, HttpStatusCode.NotFound, "not_found");
    }

    [Fact]
    public async Task Unhandled_exception_discloses_nothing()
    {
        await using var api = new ApiFactory(database.ConnectionString, "Development");

        var response = await api.CreateHttpsClient().GetAsync("/api/v1/test-probe/throw", Token);

        await AssertProblem(response, HttpStatusCode.InternalServerError, "internal_error");
        var body = await response.Content.ReadAsStringAsync(Token);
        Assert.DoesNotContain("secret-host", body);
        Assert.DoesNotContain(nameof(InvalidOperationException), body);
        Assert.DoesNotContain("   at ", body);
        Assert.True(response.Headers.Contains("X-Content-Type-Options"));
    }

    [Fact]
    public async Task Missing_field_is_reported_with_a_field_code()
    {
        await using var api = new ApiFactory(database.ConnectionString);

        var response = await api.CreateHttpsClient().PostAsJsonAsync("/api/v1/test-probe/validate", new { }, Token);

        var problem = await AssertProblem(response, HttpStatusCode.BadRequest, "validation_failed");
        Assert.Equal("required", problem.GetProperty("errors").GetProperty("name")[0].GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("""{"name":"a","role":"Admin"}""")]
    [InlineData("{not json")]
    public async Task Unknown_members_and_malformed_json_are_refused_without_type_names(string json)
    {
        await using var api = new ApiFactory(database.ConnectionString);

        var response = await api.CreateHttpsClient().PostAsync(
            "/api/v1/test-probe/validate", new StringContent(json, Encoding.UTF8, "application/json"), Token);

        await AssertProblem(response, HttpStatusCode.BadRequest, "validation_failed");
        Assert.DoesNotContain("ProbeRequest", await response.Content.ReadAsStringAsync(Token));
    }
}
