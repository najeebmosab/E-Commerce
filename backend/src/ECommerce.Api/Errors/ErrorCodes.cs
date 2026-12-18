namespace ECommerce.Api.Errors;

/// <summary>
/// Machine-readable codes from docs/api/API_ERROR_CONTRACT.md. Only the codes that can be produced so far;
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
    public const string DuplicateEmail = "duplicate_email";
    public const string InvalidCredentials = "invalid_credentials";
    public const string AccountDeactivated = "account_deactivated";
    public const string SessionExpired = "session_expired";
    public const string RefreshSuperseded = "refresh_superseded";
    public const string ResetTokenInvalid = "reset_token_invalid";
    public const string PasswordIncorrect = "password_incorrect";
    public const string CsrfRejected = "csrf_rejected";
    public const string ConcurrencyConflict = "concurrency_conflict";
    public const string DuplicateName = "duplicate_name";
    public const string DuplicateSku = "duplicate_sku";
    public const string InUse = "in_use";
    public const string CategoryDepthExceeded = "category_depth_exceeded";
    public const string InvalidTransition = "invalid_transition";
    public const string PublishRequirementsNotMet = "publish_requirements_not_met";
    public const string InvalidImage = "invalid_image";
    public const string InsufficientStock = "insufficient_stock";
    public const string IdempotencyKeyReused = "idempotency_key_reused";
    public const string QuantityExceedsStock = "quantity_exceeds_stock";
    public const string CartItemUnavailable = "cart_item_unavailable";
    public const string CartEmpty = "cart_empty";
    public const string CouponInvalid = "coupon_invalid";
    public const string DuplicateCode = "duplicate_code";
    public const string UsageLimitBelowRedeemed = "usage_limit_below_redeemed";
    public const string IdempotencyKeyRequired = "idempotency_key_required";
    public const string OutOfStock = "out_of_stock";
    public const string TotalChanged = "total_changed";
    public const string CouponUnavailable = "coupon_unavailable";
    public const string RefundNotApplicable = "refund_not_applicable";
    public const string OrderNotPayable = "order_not_payable";
    public const string InvalidSignature = "invalid_signature";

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
