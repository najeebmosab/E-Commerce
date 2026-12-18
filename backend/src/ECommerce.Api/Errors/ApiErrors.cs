using ECommerce.Application.Common;
using System.Text.Json.Serialization;
using ECommerce.Api.Middleware;
using ECommerce.Application.Features.Auth;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace ECommerce.Api.Errors;

public sealed record FieldError(
    string Code,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyDictionary<string, int>? Params = null);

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

    /// <summary>An error response for an expected failure.</summary>
    public static ObjectResult Result(HttpContext http, int status, string code)
    {
        var problem = new ProblemDetails { Status = status };
        problem.Extensions["code"] = code;
        return ToResult(problem, http);
    }

    public static ObjectResult Result(HttpContext http, Failure failure)
    {
        var (status, code) = failure.Error switch
        {
            AppError.ValidationFailed => (StatusCodes.Status400BadRequest, ErrorCodes.ValidationFailed),
            AppError.DuplicateEmail => (StatusCodes.Status409Conflict, ErrorCodes.DuplicateEmail),
            AppError.InvalidCredentials => (StatusCodes.Status401Unauthorized, ErrorCodes.InvalidCredentials),
            AppError.AccountDeactivated => (StatusCodes.Status403Forbidden, ErrorCodes.AccountDeactivated),
            AppError.SessionExpired => (StatusCodes.Status401Unauthorized, ErrorCodes.SessionExpired),
            AppError.RefreshSuperseded => (StatusCodes.Status409Conflict, ErrorCodes.RefreshSuperseded),
            AppError.ResetTokenInvalid => (StatusCodes.Status422UnprocessableEntity, ErrorCodes.ResetTokenInvalid),
            AppError.PasswordIncorrect => (StatusCodes.Status422UnprocessableEntity, ErrorCodes.PasswordIncorrect),
            AppError.NotFound => (StatusCodes.Status404NotFound, ErrorCodes.NotFound),
            AppError.ConcurrencyConflict => (StatusCodes.Status409Conflict, ErrorCodes.ConcurrencyConflict),
            AppError.DuplicateName => (StatusCodes.Status409Conflict, ErrorCodes.DuplicateName),
            AppError.DuplicateSku => (StatusCodes.Status409Conflict, ErrorCodes.DuplicateSku),
            AppError.InUse => (StatusCodes.Status409Conflict, ErrorCodes.InUse),
            AppError.CategoryDepthExceeded => (StatusCodes.Status422UnprocessableEntity, ErrorCodes.CategoryDepthExceeded),
            AppError.InvalidTransition => (StatusCodes.Status409Conflict, ErrorCodes.InvalidTransition),
            AppError.PublishRequirementsNotMet => (StatusCodes.Status422UnprocessableEntity, ErrorCodes.PublishRequirementsNotMet),
            AppError.FileTooLarge => (StatusCodes.Status413PayloadTooLarge, ErrorCodes.FileTooLarge),
            AppError.UnsupportedMediaType => (StatusCodes.Status415UnsupportedMediaType, ErrorCodes.UnsupportedMediaType),
            AppError.InvalidImage => (StatusCodes.Status422UnprocessableEntity, ErrorCodes.InvalidImage),
            AppError.InsufficientStock => (StatusCodes.Status409Conflict, ErrorCodes.InsufficientStock),
            AppError.IdempotencyKeyReused => (StatusCodes.Status422UnprocessableEntity, ErrorCodes.IdempotencyKeyReused),
            AppError.QuantityExceedsStock => (StatusCodes.Status409Conflict, ErrorCodes.QuantityExceedsStock),
            AppError.CartItemUnavailable => (StatusCodes.Status409Conflict, ErrorCodes.CartItemUnavailable),
            AppError.CartEmpty => (StatusCodes.Status409Conflict, ErrorCodes.CartEmpty),
            AppError.CouponInvalid => (StatusCodes.Status422UnprocessableEntity, ErrorCodes.CouponInvalid),
            AppError.DuplicateCode => (StatusCodes.Status409Conflict, ErrorCodes.DuplicateCode),
            AppError.UsageLimitBelowRedeemed => (StatusCodes.Status422UnprocessableEntity, ErrorCodes.UsageLimitBelowRedeemed),
            AppError.OutOfStock => (StatusCodes.Status409Conflict, ErrorCodes.OutOfStock),
            AppError.TotalChanged => (StatusCodes.Status409Conflict, ErrorCodes.TotalChanged),
            AppError.CouponUnavailable => (StatusCodes.Status409Conflict, ErrorCodes.CouponUnavailable),
            AppError.RefundNotApplicable => (StatusCodes.Status409Conflict, ErrorCodes.RefundNotApplicable),
            AppError.OrderNotPayable => (StatusCodes.Status409Conflict, ErrorCodes.OrderNotPayable),
            _ => throw new ArgumentOutOfRangeException(nameof(failure), failure.Error, "Unmapped error."),
        };
        var problem = new ProblemDetails { Status = status };
        problem.Extensions["code"] = code;
        foreach (var (name, value) in failure.Extras ?? new Dictionary<string, object>())
        {
            problem.Extensions[name] = value;
        }

        if (failure.Fields is { } fields)
        {
            problem.Extensions["errors"] = fields.GroupBy(f => f.Field).ToDictionary(
                group => group.Key,
                group => group.Select(f => new FieldError(
                    f.Code, f.Min is { } min ? new Dictionary<string, int> { ["min"] = min } : null)).ToArray());
        }

        return ToResult(problem, http);
    }

    /// <summary>For responses written outside a controller.</summary>
    public static Task WriteAsync(HttpContext http, int status, string code)
    {
        var problem = new ProblemDetails { Status = status };
        problem.Extensions["code"] = code;
        Complete(problem, http);
        http.Response.StatusCode = status;
        return http.Response.WriteAsJsonAsync(problem, options: null, contentType: "application/problem+json");
    }

    private static ObjectResult ToResult(ProblemDetails problem, HttpContext http)
    {
        Complete(problem, http);
        return new ObjectResult(problem)
        {
            StatusCode = problem.Status,
            ContentTypes = { "application/problem+json" },
        };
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
        return ToResult(problem, context.HttpContext);
    }

    /// <summary>"Name.En" becomes "name.en", so that a nested field is named as the client sent it.</summary>
    private static string ToCamelCase(string key) =>
        key.Length == 0 || key[0] == '$'
            ? "body"
            : string.Join('.', key.Split('.').Select(part => part.Length == 0 ? part : char.ToLowerInvariant(part[0]) + part[1..]));
}
