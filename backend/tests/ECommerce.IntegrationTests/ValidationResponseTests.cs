using ECommerce.Api.Errors;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace ECommerce.IntegrationTests;

public class ValidationResponseTests
{
    // "" and "$..." both describe the request body and share one name in the response.
    [Fact]
    public void Several_body_errors_are_merged_instead_of_failing()
    {
        var services = new ServiceCollection().AddLogging();
        services.AddControllers();
        services.AddApiErrors();
        var factory = services.BuildServiceProvider()
            .GetRequiredService<IOptions<ApiBehaviorOptions>>().Value.InvalidModelStateResponseFactory;
        var context = new ActionContext { HttpContext = new DefaultHttpContext() };
        context.ModelState.AddModelError("", "required");
        context.ModelState.AddModelError("$.role", "parser detail");

        var result = Assert.IsType<ObjectResult>(factory(context));

        var problem = Assert.IsType<ProblemDetails>(result.Value);
        var errors = Assert.IsType<Dictionary<string, FieldError[]>>(problem.Extensions["errors"]);
        Assert.Equal(["required", "invalid_format"], errors["body"].Select(e => e.Code));
    }
}
