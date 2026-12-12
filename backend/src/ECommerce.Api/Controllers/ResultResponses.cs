using ECommerce.Api.Errors;
using ECommerce.Application.Common;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

/// <summary>Turns the outcome of an operation into the response of the API contract.</summary>
internal static class ResultResponses
{
    public static ActionResult<T> Respond<T>(this ControllerBase controller, Result<T> result) =>
        result.Failure is { } failure ? ApiErrors.Result(controller.HttpContext, failure) : result.Value!;

    public static ActionResult<T> RespondCreated<T>(this ControllerBase controller, Result<T> result) =>
        result.Failure is { } failure
            ? ApiErrors.Result(controller.HttpContext, failure)
            : new ObjectResult(result.Value) { StatusCode = StatusCodes.Status201Created };

    public static IActionResult RespondEmpty(this ControllerBase controller, Result<Done> result) =>
        result.Failure is { } failure ? ApiErrors.Result(controller.HttpContext, failure) : controller.NoContent();
}
