using ECommerce.Domain.Common;

namespace ECommerce.Domain.Auditing;

public class AuditLogEntry
{
    public long Id { get; set; }
    public ActorType ActorType { get; set; }
    public Guid? ActorUserId { get; set; }
    public string Action { get; set; } = null!;
    public string TargetType { get; set; } = null!;
    public string TargetId { get; set; } = null!;
    public string? DetailsJson { get; set; }
    public string? CorrelationId { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}
