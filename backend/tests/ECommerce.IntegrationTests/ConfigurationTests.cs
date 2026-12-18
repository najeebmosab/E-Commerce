using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Options;

namespace ECommerce.IntegrationTests;

public class ConfigurationTests
{
    private const string Connection = "Server=unused;Database=unused";

    [Theory]
    [InlineData("")]
    [InlineData("dG9vLXNob3J0")]
    [InlineData("not base64 at all, but certainly long enough to pass a length check")]
    public void Startup_fails_without_a_usable_signing_key(string key)
    {
        using var api = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:Default", Connection);
            builder.UseSetting("Auth:PublicBaseUrl", "https://localhost");
            builder.UseSetting("Payments:GatewaySecret", new string('s', 40));
            builder.UseSetting("Auth:SigningKey", key);
        });

        var exception = Assert.Throws<OptionsValidationException>(() => api.CreateClient());

        Assert.Contains("Auth:SigningKey is missing or too short", exception.Message);
    }

    [Theory]
    [InlineData("")]
    [InlineData("too short")]
    public void Startup_fails_without_a_usable_payment_gateway_secret(string secret)
    {
        using var api = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:Default", Connection);
            builder.UseSetting("Auth:PublicBaseUrl", "https://localhost");
            builder.UseSetting("Auth:SigningKey", Convert.ToBase64String(new byte[32]));
            builder.UseSetting("Payments:GatewaySecret", secret);
        });

        var exception = Assert.Throws<OptionsValidationException>(() => api.CreateClient());

        Assert.Contains("Payments:GatewaySecret is missing or too short", exception.Message);
        Assert.DoesNotContain("too short\"", exception.Message);
    }

    [Fact]
    public void Startup_fails_with_a_clear_message_when_the_connection_string_is_missing()
    {
        using var api = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:Default", "");
            builder.UseSetting("Auth:PublicBaseUrl", "https://localhost");
            builder.UseSetting("Payments:GatewaySecret", new string('s', 40));
            builder.UseSetting("Auth:SigningKey", Convert.ToBase64String(new byte[32]));
        });

        var exception = Assert.Throws<OptionsValidationException>(() => api.CreateClient());

        Assert.Contains("ConnectionStrings:Default is missing", exception.Message);
    }
}
