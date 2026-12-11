using System.ComponentModel.DataAnnotations;
using ECommerce.Api.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.IntegrationTests;

/// <summary>Exists only inside the test host, to exercise error handling and validation.</summary>
[ApiController]
[Route("api/v1/test-probe")]
[AllowAnonymous]
public sealed class ProbeController : ControllerBase
{
    public const string SecretDetail = "Server=secret-host;Password=do-not-leak";

    [HttpGet("throw")]
    public IActionResult Throw() => throw new InvalidOperationException(SecretDetail);

    [HttpPost("validate")]
    public IActionResult Validate(ProbeRequest request) => Ok(request);
}

/// <summary>Stands in for the administration controllers, which come in later stages.</summary>
[Route("api/v1/admin/test-probe")]
public sealed class AdminProbeController : AdminControllerBase
{
    [HttpGet]
    public IActionResult Get() => NoContent();
}

/// <summary>An endpoint that says nothing about authorization, so the default must protect it.</summary>
[ApiController]
[Route("api/v1/unmarked-test-probe")]
public sealed class UnmarkedProbeController : ControllerBase
{
    [HttpGet]
    public IActionResult Get() => NoContent();
}

public sealed class ProbeRequest
{
    [Required(ErrorMessage = "required")]
    public string? Name { get; init; }
}
