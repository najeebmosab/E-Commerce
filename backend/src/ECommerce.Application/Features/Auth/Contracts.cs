using System.ComponentModel.DataAnnotations;
using ECommerce.Domain.Common;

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

    [SupportedLanguage]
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

    [SupportedLanguage]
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

    [Required(ErrorMessage = "required"), SupportedLanguage]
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
}

/// <summary>
/// One of the languages of the application, or nothing. Not a regular expression: that attribute
/// accepts an empty string, which the database then refuses.
/// </summary>
internal sealed class SupportedLanguageAttribute : ValidationAttribute
{
    public SupportedLanguageAttribute() => ErrorMessage = "not_allowed";

    public override bool IsValid(object? value) =>
        value is null or LanguageCodes.English or LanguageCodes.Arabic or LanguageCodes.Hebrew;
}
