using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.IntegrationTests;

/// <summary>Exists only inside the test host, to exercise error handling and validation.</summary>
[ApiController]
[Route("api/v1/test-probe")]
public sealed class ProbeController : ControllerBase
{
    public const string SecretDetail = "Server=secret-host;Password=do-not-leak";

    [HttpGet("throw")]
    public IActionResult Throw() => throw new InvalidOperationException(SecretDetail);

    [HttpPost("validate")]
    public IActionResult Validate(ProbeRequest request) => Ok(request);
}

public sealed class ProbeRequest
{
    [Required(ErrorMessage = "required")]
    public string? Name { get; init; }
}
