using ECommerce.Application.Abstractions;
using ECommerce.Application.Features.Health;

namespace ECommerce.UnitTests;

public class GetHealthHandlerTests
{
    [Theory]
    [InlineData(true, HealthState.Healthy)]
    [InlineData(false, HealthState.Unhealthy)]
    public async Task Handle_reports_the_database_state(bool ready, HealthState expected)
    {
        var handler = new GetHealthHandler(new StubDatabase(ready));

        var response = await handler.Handle(TestContext.Current.CancellationToken);

        Assert.Equal(expected, response.Status);
    }

    private sealed class StubDatabase(bool ready) : IDatabaseStatus
    {
        public Task<bool> IsReadyAsync(CancellationToken cancellationToken) => Task.FromResult(ready);
    }
}
