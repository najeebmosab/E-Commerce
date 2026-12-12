using ECommerce.Application.Abstractions;
using ECommerce.Infrastructure.Identity;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>Who a seed command acts as: the system itself, so it needs no account.</summary>
public sealed class SeedActor : ICurrentUser
{
    public Guid UserId => Guid.Empty;
    public Guid? ActorId => null;
    public Guid SessionId => Guid.Empty;
    public string Role => RoleNames.Admin;
    public string? CorrelationId => "seed-demo";
}
