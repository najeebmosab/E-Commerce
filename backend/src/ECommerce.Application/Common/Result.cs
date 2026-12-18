namespace ECommerce.Application.Common;

/// <summary>Expected failures, named by the codes in docs/api/API_ERROR_CONTRACT.md.</summary>
public enum AppError
{
    ValidationFailed,
    DuplicateEmail,
    InvalidCredentials,
    AccountDeactivated,
    SessionExpired,
    RefreshSuperseded,
    ResetTokenInvalid,
    PasswordIncorrect,
    NotFound,
    ConcurrencyConflict,
    DuplicateName,
    DuplicateSku,
    InUse,
    CategoryDepthExceeded,
    InvalidTransition,
    PublishRequirementsNotMet,
    FileTooLarge,
    UnsupportedMediaType,
    InvalidImage,
    InsufficientStock,
    IdempotencyKeyReused,
    QuantityExceedsStock,
    CartItemUnavailable,
    CartEmpty,
    CouponInvalid,
    DuplicateCode,
    UsageLimitBelowRedeemed,
    OutOfStock,
    TotalChanged,
    CouponUnavailable,
    RefundNotApplicable,
    OrderNotPayable,
}

/// <param name="Field">The request field, in camelCase.</param>
/// <param name="Code">A field code such as <c>too_short</c>.</param>
/// <param name="Min">The minimum length, for <c>too_short</c>.</param>
public sealed record FieldProblem(string Field, string Code, int? Min = null);

/// <param name="Extras">Extra members of the error response, such as the reason a coupon was refused.</param>
public sealed record Failure(
    AppError Error, IReadOnlyList<FieldProblem>? Fields = null, IReadOnlyDictionary<string, object>? Extras = null);

public sealed class Result<T>
{
    private Result(T? value, Failure? failure)
    {
        Value = value;
        Failure = failure;
    }

    public T? Value { get; }
    public Failure? Failure { get; }

    public static implicit operator Result<T>(T value) => new(value, null);
    public static implicit operator Result<T>(Failure failure) => new(default, failure);
    public static implicit operator Result<T>(AppError error) => new(default, new Failure(error));
}

/// <summary>For operations that return nothing on success.</summary>
public readonly record struct Done;
