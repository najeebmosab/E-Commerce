using System.Text.Json;
using ECommerce.Application.Abstractions;
using ECommerce.Domain.Auditing;
using ECommerce.Domain.Common;
using ECommerce.Infrastructure.Persistence;

namespace ECommerce.Infrastructure.Auditing;

/// <summary>
/// Records an administrator's action (BR-LOG-01). The entry is only added to the context, so that it is
/// saved together with the change it describes. <paramref name="details"/> must never hold a secret.
/// </summary>
public sealed class AuditTrail(AppDbContext db, ICurrentUser caller, TimeProvider time)
{
    public void Add(string action, string targetType, int targetId, object? details = null) =>
        db.AuditLogEntries.Add(new AuditLogEntry
        {
            ActorType = caller.ActorId is null ? ActorType.System : ActorType.Admin,
            ActorUserId = caller.ActorId,
            Action = action,
            TargetType = targetType,
            TargetId = targetId.ToString(System.Globalization.CultureInfo.InvariantCulture),
            DetailsJson = details is null ? null : JsonSerializer.Serialize(details, JsonSerializerOptions.Web),
            CorrelationId = caller.CorrelationId,
            CreatedAtUtc = time.GetUtcNow().UtcDateTime,
        });
}
