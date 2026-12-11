using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Options;

namespace ECommerce.IntegrationTests;

public class ConfigurationTests
{
    [Fact]
    public void Startup_fails_with_a_clear_message_when_the_connection_string_is_missing()
    {
        using var api = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:Default", "");
        });

        var exception = Assert.Throws<OptionsValidationException>(() => api.CreateClient());

        Assert.Contains("ConnectionStrings:Default is missing", exception.Message);
    }
}
