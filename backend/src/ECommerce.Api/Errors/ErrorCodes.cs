namespace ECommerce.Api.Errors;

/// <summary>
/// Machine-readable codes from docs/api/API_ERROR_CONTRACT.md. Only the codes the foundation can produce;
/// each later stage adds its own.
/// </summary>
public static class ErrorCodes
{
    public const string ValidationFailed = "validation_failed";
    public const string Unauthenticated = "unauthenticated";
    public const string Forbidden = "forbidden";
    public const string NotFound = "not_found";
    public const string FileTooLarge = "file_too_large";
    public const string UnsupportedMediaType = "unsupported_media_type";
    public const string RateLimited = "rate_limited";
    public const string InternalError = "internal_error";

    /// <summary>Field-level codes allowed inside <c>errors</c>.</summary>
    public static readonly IReadOnlySet<string> Fields = new HashSet<string>
    {
        "required", "too_long", "too_short", "invalid_format", "out_of_range", "not_allowed", "already_used",
    };

    public static string ForStatus(int status) => status switch
    {
        StatusCodes.Status401Unauthorized => Unauthenticated,
        StatusCodes.Status403Forbidden => Forbidden,
        StatusCodes.Status404NotFound => NotFound,
        StatusCodes.Status413PayloadTooLarge => FileTooLarge,
        StatusCodes.Status415UnsupportedMediaType => UnsupportedMediaType,
        StatusCodes.Status429TooManyRequests => RateLimited,
        >= 500 => InternalError,
        _ => ValidationFailed,
    };
}
