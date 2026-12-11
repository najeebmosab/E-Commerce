namespace ECommerce.Domain.Payments;

public enum PaymentAttemptStatus { Initiated, Succeeded, Failed }

public enum PaymentOutcome { Succeeded, Failed }

public enum NotificationResult { Applied, RefundFlagged, FailureRecorded, NoChange, AmountMismatch, UnknownSession }

public class PaymentAttempt
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public string SessionReference { get; set; } = null!;
    public string? ProviderTransactionId { get; set; }
    public Guid? ClientRequestKey { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = "ILS";
    public PaymentAttemptStatus Status { get; set; } = PaymentAttemptStatus.Initiated;
    public bool IsApplied { get; set; }
    public bool NeedsRefund { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? CompletedAtUtc { get; set; }
}

public class PaymentNotification
{
    public long Id { get; set; }
    public Guid EventId { get; set; }
    public string SessionReference { get; set; } = null!;
    public string ProviderTransactionId { get; set; } = null!;
    public PaymentOutcome Outcome { get; set; }
    public decimal Amount { get; set; }
    public string Currency { get; set; } = null!;
    public byte[] PayloadHash { get; set; } = [];
    public int? PaymentAttemptId { get; set; }
    public NotificationResult Result { get; set; }
    public DateTime ReceivedAtUtc { get; set; }
}

public class Refund
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int PaymentAttemptId { get; set; }
    public decimal Amount { get; set; }
    public string Note { get; set; } = null!;
    public Guid RecordedByUserId { get; set; }
    public DateTime RecordedAtUtc { get; set; }
}
