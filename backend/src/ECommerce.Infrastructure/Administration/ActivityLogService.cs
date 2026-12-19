using System.Text.Json;
using ECommerce.Application.Features.Administration;
using ECommerce.Domain.Common;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Administration;

/// <summary>
/// The administrative activity, newest first (BR-LOG-01). Only what an administrator or the application itself did:
/// sign-in security events of customers stay in the table and are not shown here (decision D3). The correlation id
/// and every other internal column are left out.
/// </summary>
internal sealed class ActivityLogService(AppDbContext db) : IActivityLogService
{
    public async Task<ActivityPage> ListAsync(ActivityQuery query, CancellationToken cancellationToken)
    {
        var found = db.AuditLogEntries.AsNoTracking()
            .Where(e => e.ActorType == ActorType.Admin || e.ActorType == ActorType.System);
        var total = await found.CountAsync(cancellationToken);
        var rows = await found.OrderByDescending(e => e.CreatedAtUtc).ThenByDescending(e => e.Id)
            .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
            .Select(e => new
            {
                e.Id,
                ActorName = e.ActorUserId == null ? null : db.Users.Where(u => u.Id == e.ActorUserId).Select(u => u.FullName).FirstOrDefault(),
                e.ActorType,
                e.Action,
                e.TargetType,
                e.TargetId,
                e.DetailsJson,
                e.CreatedAtUtc,
            })
            .ToListAsync(cancellationToken);
        var items = rows.Select(r => new ActivityEntry(
            r.Id, r.ActorName, r.ActorType.ToString(), r.Action, r.TargetType, r.TargetId, Parse(r.DetailsJson),
            DateTime.SpecifyKind(r.CreatedAtUtc, DateTimeKind.Utc))).ToList();
        return new ActivityPage(items, query.Page, query.PageSize, total, (total + query.PageSize - 1) / query.PageSize);
    }

    private static JsonElement? Parse(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return null;
        }

        try
        {
            using var document = JsonDocument.Parse(json);
            return document.RootElement.Clone();
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
