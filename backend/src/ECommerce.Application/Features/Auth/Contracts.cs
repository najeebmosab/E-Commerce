using System.ComponentModel.DataAnnotations;

namespace ECommerce.Application.Features.Auth;

// Request and response shapes of docs/api/openapi.yaml. Validation messages are field codes.
// A request carries only what a caller may set: there is no role, id or status to bind.

public sealed class RegisterRequest
{
    [Required(ErrorMessage = "required"), MaxLength(100, ErrorMessage = "too_long")]
    public string? FullName { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(256, ErrorMessage = "too_long")]
    [RegularExpression(Formats.Email, ErrorMessage = "invalid_format")]
    public string? Email { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(128, ErrorMessage = "too_long")]
    public string? Password { get; init; }

    [RegularExpression(Formats.Language, ErrorMessage = "not_allowed")]
    public string? Language { get; init; }
}

public sealed class LoginRequest
{
    [Required(ErrorMessage = "required"), MaxLength(256, ErrorMessage = "too_long")]
    [RegularExpression(Formats.Email, ErrorMessage = "invalid_format")]
    public string? Email { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(128, ErrorMessage = "too_long")]
    public string? Password { get; init; }
}

public sealed class ForgotPasswordRequest
{
    [Required(ErrorMessage = "required"), MaxLength(256, ErrorMessage = "too_long")]
    [RegularExpression(Formats.Email, ErrorMessage = "invalid_format")]
    public string? Email { get; init; }

    [RegularExpression(Formats.Language, ErrorMessage = "not_allowed")]
    public string? Language { get; init; }
}

public sealed class ResetPasswordRequest
{
    [Required(ErrorMessage = "required"), MaxLength(256, ErrorMessage = "too_long")]
    [RegularExpression(Formats.Email, ErrorMessage = "invalid_format")]
    public string? Email { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(1000, ErrorMessage = "too_long")]
    public string? Token { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(128, ErrorMessage = "too_long")]
    public string? NewPassword { get; init; }
}

public sealed class UpdateMeRequest
{
    [Required(ErrorMessage = "required"), MaxLength(100, ErrorMessage = "too_long")]
    public string? FullName { get; init; }

    [MaxLength(30, ErrorMessage = "too_long")]
    public string? Phone { get; init; }

    [Required(ErrorMessage = "required"), RegularExpression(Formats.Language, ErrorMessage = "not_allowed")]
    public string? Language { get; init; }
}

public sealed class ChangePasswordRequest
{
    [Required(ErrorMessage = "required"), MaxLength(128, ErrorMessage = "too_long")]
    public string? CurrentPassword { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(128, ErrorMessage = "too_long")]
    public string? NewPassword { get; init; }
}

public sealed record Me(Guid Id, string FullName, string Email, string? Phone, string Role, string Language);

public sealed record AuthResult(string AccessToken, DateTime AccessTokenExpiresAt, Me User);

internal static class Formats
{
    /// <summary>One @, something on both sides, a dot in the domain, no spaces or control characters.</summary>
    public const string Email = @"^[^@\s\p{C}]+@[^@\s\p{C}]+\.[^@\s\p{C}]+$";

    public const string Language = "^(en|ar|he)$";
}
