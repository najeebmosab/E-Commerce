using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace ECommerce.Application.Features.Administration;

public sealed class ActivityQuery
{
    [Range(1, 100000, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    [Range(1, 100, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = 20;
}

/// <param name="ActorName">The administrator's name; null when the application acted by itself.</param>
/// <param name="ActorType"><c>Admin</c> or <c>System</c>.</param>
/// <param name="Details">The stored details of the action. Never a secret (BR-LOG-01).</param>
public sealed record ActivityEntry(
    long Id, string? ActorName, string ActorType, string Action, string TargetType, string TargetId,
    JsonElement? Details, DateTime CreatedAt);

public sealed record ActivityPage(
    IReadOnlyList<ActivityEntry> Items, int Page, int PageSize, int TotalItems, int TotalPages);

/// <summary>Read-only: there is no way to change or remove an entry.</summary>
public interface IActivityLogService
{
    Task<ActivityPage> ListAsync(ActivityQuery query, CancellationToken cancellationToken);
}
