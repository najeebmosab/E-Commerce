using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Domain.Payments;

namespace ECommerce.Application.Features.Payments;

/// <summary>A started payment. The customer is sent to the sandbox with this reference; nothing else identifies the attempt.</summary>
public sealed record PaymentSession(string SessionReference, decimal Amount, string Currency, DateTime ExpiresAt);

/// <param name="Replayed">True when the same key had already started this session.</param>
public sealed record StartedPayment(PaymentSession Session, bool Replayed);

public static class SimulatorScenarios
{
    public const string Success = "success";
    public const string Failure = "failure";
    public const string DelayedSuccess = "delayed_success";
    public const string DuplicateNotification = "duplicate_notification";
    public const string DuplicateCharge = "duplicate_charge";
    public const string Timeout = "timeout";

    public static readonly string[] All = [Success, Failure, DelayedSuccess, DuplicateNotification, DuplicateCharge, Timeout];
}

/// <summary>What the sandbox screen chooses. There is no card field: the simulator never sees card data (BR-PAY-07).</summary>
public sealed class SimulateRequest
{
    [Required(ErrorMessage = "required"), AllowedValues(
        SimulatorScenarios.Success, SimulatorScenarios.Failure, SimulatorScenarios.DelayedSuccess,
        SimulatorScenarios.DuplicateNotification, SimulatorScenarios.DuplicateCharge, SimulatorScenarios.Timeout,
        ErrorMessage = "not_allowed")]
    public string? Scenario { get; init; }
}

public sealed record SimulateAccepted(string Scenario, int? NotificationDelaySeconds);

/// <summary>The gateway's callback: the only way a payment result enters the system (BR-PAY-03).</summary>
public sealed class PaymentNotificationRequest
{
    [Required(ErrorMessage = "required")]
    public Guid? EventId { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(40, ErrorMessage = "too_long")]
    public string? SessionReference { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(64, ErrorMessage = "too_long"), RegularExpression("^[A-Za-z0-9_-]+$", ErrorMessage = "invalid_format")]
    public string? TransactionId { get; init; }

    [Required(ErrorMessage = "required")]
    public PaymentOutcome? Outcome { get; init; }

    [Required(ErrorMessage = "required"), Range(0.01, 100000000, ErrorMessage = "out_of_range")]
    public decimal? Amount { get; init; }

    [Required(ErrorMessage = "required"), RegularExpression("^[A-Z]{3}$", ErrorMessage = "invalid_format")]
    public string? Currency { get; init; }

    [Required(ErrorMessage = "required")]
    public DateTime? OccurredAt { get; init; }
}

public sealed record NotificationAck(bool Received);

public interface IPaymentService
{
    /// <summary>T2.</summary>
    Task<Result<StartedPayment>> StartAsync(string orderNumber, Guid idempotencyKey, CancellationToken cancellationToken);
}

public interface IPaymentSimulator
{
    Task<Result<SimulateAccepted>> SimulateAsync(string sessionReference, string scenario, CancellationToken cancellationToken);
}

public interface IPaymentNotifications
{
    /// <summary>T3. Never throws for a notification that is merely unwelcome: every outcome is recorded and acknowledged.</summary>
    Task ApplyAsync(PaymentNotificationRequest notification, byte[] payloadHash, CancellationToken cancellationToken);
}
