using ECommerce.Application.Abstractions;

namespace ECommerce.Application.Features.Health;

public enum HealthState { Healthy, Unhealthy }

public sealed record HealthResponse(HealthState Status);

public sealed class GetHealthHandler(IDatabaseStatus database)
{
    public async Task<HealthResponse> Handle(CancellationToken cancellationToken)
    {
        var ready = await database.IsReadyAsync(cancellationToken);
        return new HealthResponse(ready ? HealthState.Healthy : HealthState.Unhealthy);
    }
}
