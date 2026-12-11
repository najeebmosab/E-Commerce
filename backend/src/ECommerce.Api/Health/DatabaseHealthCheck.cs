using ECommerce.Application.Abstractions;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace ECommerce.Api.Health;

public sealed class DatabaseHealthCheck(IDatabaseStatus database) : IHealthCheck
{
    public const string ReadyTag = "ready";

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default) =>
        await database.IsReadyAsync(cancellationToken) ? HealthCheckResult.Healthy() : HealthCheckResult.Unhealthy();
}
