using ECommerce.Domain.Notifications;
using ECommerce.Application.Abstractions;
using ECommerce.Infrastructure.Orders;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

/// <summary>
/// The outbox's delivery guarantee is at least once. These tests pin what the lease does and does not give (round 4 review):
/// a provider timeout counts as a failed try, a send that outlives its lease cannot overwrite the later result.
/// </summary>
public class OutboxLeaseTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private sealed class Scripted(Func<int, Task> behaviour) : IEmailSender
    {
        private int _calls;

        public int Calls => _calls;

        public Task SendAsync(EmailMessage message, CancellationToken cancellationToken) => behaviour(Interlocked.Increment(ref _calls));
    }

    private async Task<(AuthHarness App, Scripted Sender, string Recipient)> OneMessageAsync(Func<int, Task> behaviour)
    {
        var sender = new Scripted(behaviour);
        var app = new AuthHarness(database, configureServices: services => services.AddSingleton<IEmailSender>(sender));
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        Expect(System.Net.HttpStatusCode.Created, await app.OrderAsync(customer, await app.NewAddressAsync(customer)));
        return (app, sender, customer.Email);
    }

    private async Task<(EmailStatus Status, int Attempts, string? Error)> StateAsync(string recipient)
    {
        await using var db = database.CreateContext();
        var m = await db.EmailOutbox.AsNoTracking().Where(x => x.RecipientEmail == recipient).OrderBy(x => x.Id).FirstAsync(Token);
        return (m.Status, m.AttemptCount, m.LastError);
    }

    [Fact]
    public async Task A_provider_that_always_times_out_ends_in_Failed_after_five_tries()
    {
        var (app, sender, recipient) = await OneMessageAsync(_ => throw new TaskCanceledException("provider timeout"));
        await using var _ = app;
        var service = app.Api.Services.GetRequiredService<OrderEmailService>();

        for (var i = 0; i < 6; i++)
        {
            await service.SendDueAsync(Token, [recipient]);
            app.Api.Clock.Advance(TimeSpan.FromHours(6));
        }

        var state = await StateAsync(recipient);
        Assert.Equal(EmailStatus.Failed, state.Status);
        Assert.Equal(5, state.Attempts);
        Assert.Equal(5, sender.Calls);
    }

    [Fact]
    public async Task A_send_that_outlives_its_lease_cannot_overwrite_the_later_result()
    {
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var (app, sender, recipient) = await OneMessageAsync(call => call == 1 ? release.Task : Task.CompletedTask);
        await using var _ = app;
        var service = app.Api.Services.GetRequiredService<OrderEmailService>();

        var slow = service.SendDueAsync(Token, [recipient]);
        while (sender.Calls < 1) { await Task.Delay(20, Token); }
        app.Api.Clock.Advance(TimeSpan.FromMinutes(10));               // the first worker's lease has ended
        var second = await service.SendDueAsync(Token, [recipient]);   // another worker takes over and sends
        release.SetResult();
        var first = await slow;

        Assert.Equal(1, second);
        Assert.Equal(0, first);                                        // the stale worker's result was refused
        var state = await StateAsync(recipient);
        Assert.Equal((EmailStatus.Sent, 2), (state.Status, state.Attempts));
        Assert.Equal(2, sender.Calls);                                 // at least once: the duplicate is real and documented
    }
}
