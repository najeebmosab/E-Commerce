namespace ECommerce.Domain.Notifications;

public enum EmailType { OrderConfirmed, OrderShipped, OrderDelivered, OrderCancelled }

public enum EmailStatus { Pending, Sent, Failed }

public class EmailOutboxMessage
{
    public long Id { get; set; }
    public EmailType Type { get; set; }
    public int OrderId { get; set; }
    public string RecipientEmail { get; set; } = null!;
    public string LanguageCode { get; set; } = null!;
    public EmailStatus Status { get; set; } = EmailStatus.Pending;
    public int AttemptCount { get; set; }
    public DateTime NextAttemptAtUtc { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime? SentAtUtc { get; set; }
    public string? LastError { get; set; }
}
