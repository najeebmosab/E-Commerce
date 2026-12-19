using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.IntegrationTests;

/// <summary>
/// AC-NFR-05: invalid input is answered with a 4xx, never a 5xx. Every write endpoint (found from the routing table, so a new one
/// is covered automatically) receives hostile bodies as an anonymous caller, a customer and an administrator.
/// </summary>
public class WriteEndpointFuzzTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static readonly string[] Bodies =
    [
        "null", "{}", "[]", "[null]", "\"text\"", "123", "{", "",
        "{\"items\":[null]}", "{\"options\":[null]}", "{\"lines\":[null]}", "{\"values\":[null]}",
        "{\"options\":[{\"values\":[null]}]}", "{\"options\":[{\"name\":null,\"values\":[{\"label\":null}]}]}",
        "{\"options\":[{\"id\":null,\"name\":{},\"values\":[{}]}],\"rowVersion\":null}",
        "{\"name\":null,\"email\":null,\"password\":null,\"code\":null,\"rowVersion\":null,\"reason\":null,\"status\":null}",
        "{\"name\":{\"en\":null,\"ar\":null,\"he\":null},\"categoryId\":null,\"brandId\":null}",
        "{\"name\":123,\"email\":[],\"password\":{},\"code\":true,\"quantity\":\"x\",\"variantId\":\"x\",\"price\":\"x\"}",
        "{\"quantity\":2147483647,\"delta\":-2147483648,\"price\":1e999,\"value\":-1,\"variantId\":0}",
        "{\"items\":[{\"variantId\":null,\"quantity\":null}],\"mergeKey\":null}",
    ];

    private static readonly Regex Parameter = new(@"\{(?<name>\w+)(?::(?<constraint>[^}]*))?\}", RegexOptions.Compiled);

    private static string Fill(string route, string id) =>
        Parameter.Replace(route, m => m.Groups["constraint"].Value == "int" ? id : "x");

    [Fact]
    public async Task No_write_endpoint_answers_hostile_input_with_a_server_error()
    {
        await using var app = new AuthHarness(database, new() { ["RateLimiting:PermitsPerMinute"] = "1000000" });
        var customer = await app.NewCustomerAsync();
        var admin = await app.NewAdminAsync();

        // Real identifiers too, so that bodies are read and not only routes.
        var product = await app.NewProductAsync(admin);
        var category = await app.NewCategoryAsync(admin);
        var ids = new[] { "1", "0", "2147483647", product.Id().ToString(), category.Id().ToString() };

        var routes = app.Api.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Select(e => (Route: e.RoutePattern.RawText!.TrimStart('/'),
                Method: e.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods.SingleOrDefault()))
            .Where(e => e.Method is "POST" or "PUT" or "PATCH" or "DELETE"
                && e.Route.StartsWith("api/", StringComparison.Ordinal) && !e.Route.Contains("test-probe"))
            .Where(e => !e.Route.EndsWith("/images", StringComparison.Ordinal)) // multipart upload: ImageTests
            .Distinct().ToList();
        Assert.True(routes.Count > 40, $"Only {routes.Count} write endpoints were found.");

        var failures = new List<string>();
        var sent = 0;
        foreach (var (route, method) in routes)
        {
            foreach (var id in ids)
            {
                var path = Fill(route, id);
                foreach (var (who, token) in new (string, string?)[] { ("anonymous", null), ("customer", customer.AccessToken), ("admin", admin.AccessToken) })
                {
                    foreach (var body in Bodies)
                    {
                        using var request = new HttpRequestMessage(new HttpMethod(method!), "/" + path)
                        {
                            Content = new StringContent(body, Encoding.UTF8, "application/json"),
                        };
                        request.Headers.Add("X-CSRF", "1");
                        if (token is not null)
                        {
                            request.Headers.Authorization = new("Bearer", token);
                        }

                        using var response = await app.Client.SendAsync(request, Token);
                        sent++;
                        if ((int)response.StatusCode >= 500)
                        {
                            failures.Add($"{method} /{path} as {who} with {body}: {(int)response.StatusCode}");
                        }
                    }
                }

                if (!route.Contains('{'))
                {
                    break; // the id does not matter
                }
            }
        }

        Assert.True(failures.Count == 0, $"{failures.Count} of {sent} requests failed:\n" + string.Join('\n', failures.Take(40)));
    }

    /// <summary>
    /// The earlier "options: [null]" observation (Stage 06 review), against a product that exists, so that the body is read and not
    /// only the route.
    /// </summary>
    [Fact]
    public async Task Hostile_options_and_variants_for_a_real_product_are_rejected_with_a_client_error()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        var id = product.Id();
        var version = product.Version();
        string[] bodies =
        [
            "{\"options\":[null]}", $"{{\"rowVersion\":\"{version}\",\"options\":[null]}}",
            $"{{\"rowVersion\":\"{version}\",\"options\":[{{\"name\":null,\"values\":[null]}}]}}",
            $"{{\"rowVersion\":\"{version}\",\"options\":[{{\"name\":{{\"en\":\"Size\"}},\"values\":[null]}}]}}",
            $"{{\"rowVersion\":\"{version}\",\"options\":[{{\"name\":{{\"en\":\"Size\"}},\"values\":[{{\"label\":null}}]}}]}}",
            $"{{\"rowVersion\":\"{version}\",\"options\":null}}", "null", "[null]",
        ];
        var failures = new List<string>();
        foreach (var body in bodies)
        {
            foreach (var (method, path) in new[]
            {
                (HttpMethod.Put, $"admin/products/{id}/options"), (HttpMethod.Put, $"admin/products/{id}"),
                (HttpMethod.Post, $"admin/products/{id}/variants"), (HttpMethod.Post, $"admin/products/{id}/status"),
            })
            {
                using var request = new HttpRequestMessage(method, "/api/v1/" + path)
                {
                    Content = new StringContent(body, Encoding.UTF8, "application/json"),
                };
                request.Headers.Add("X-CSRF", "1");
                request.Headers.Authorization = new("Bearer", admin.AccessToken);
                using var response = await app.Client.SendAsync(request, Token);
                if ((int)response.StatusCode >= 500 || response.StatusCode == HttpStatusCode.OK && body.Contains("null"))
                {
                    failures.Add($"{method} {path} with {body}: {(int)response.StatusCode} {await response.Content.ReadAsStringAsync(Token)}");
                }
            }
        }

        Assert.True(failures.Count == 0, string.Join('\n', failures));
    }
}
