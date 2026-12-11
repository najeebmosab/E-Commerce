using ECommerce.Api.Middleware;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace ECommerce.Api.Errors;

public sealed record FieldError(string Code);

/// <summary>Every error response is RFC 9457 Problem Details with a code, a type and a trace id.</summary>
public static class ApiErrors
{
    private const string TypeBase = "https://e-ecommerc.example/errors/";

    public static IServiceCollection AddApiErrors(this IServiceCollection services)
    {
        services.AddProblemDetails(options => options.CustomizeProblemDetails =
            context => Complete(context.ProblemDetails, context.HttpContext));
        services.AddExceptionHandler<GlobalExceptionHandler>();
        // PostConfigure, because AddControllers() sets its own factory and would otherwise win.
        services.PostConfigure<ApiBehaviorOptions>(options => options.InvalidModelStateResponseFactory = InvalidModel);
        return services;
    }

    private static void Complete(ProblemDetails problem, HttpContext http)
    {
        var status = problem.Status ?? http.Response.StatusCode;
        var code = problem.Extensions.TryGetValue("code", out var value) && value is string existing
            ? existing
            : ErrorCodes.ForStatus(status);
        problem.Status = status;
        problem.Type = TypeBase + code;
        problem.Extensions["code"] = code;
        problem.Extensions["traceId"] = CorrelationIdMiddleware.Get(http);
    }

    private static ObjectResult InvalidModel(ActionContext context)
    {
        var problem = new ProblemDetails { Status = StatusCodes.Status400BadRequest, Title = "One or more fields are invalid." };
        // Validation attributes put a field code in ErrorMessage. Anything else (such as a JSON parser
        // message, which could reveal type names) is reported only as invalid_format.
        problem.Extensions["errors"] = context.ModelState
            .Where(entry => entry.Value?.ValidationState == ModelValidationState.Invalid)
            // Grouped, because "" and "$..." keys both become "body".
            .GroupBy(entry => ToCamelCase(entry.Key))
            .ToDictionary(
                group => group.Key,
                group => group.SelectMany(entry => entry.Value!.Errors)
                    .Select(error => new FieldError(ErrorCodes.Fields.Contains(error.ErrorMessage) ? error.ErrorMessage : "invalid_format"))
                    .ToArray());
        Complete(problem, context.HttpContext);
        return new ObjectResult(problem)
        {
            StatusCode = problem.Status,
            ContentTypes = { "application/problem+json" },
        };
    }

    private static string ToCamelCase(string key) =>
        key.Length == 0 || key[0] == '$' ? "body" : char.ToLowerInvariant(key[0]) + key[1..];
}
