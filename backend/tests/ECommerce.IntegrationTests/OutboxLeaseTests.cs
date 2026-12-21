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

    private async Task<(AuthHarness App, Scripted Sender, string Recipient)> OneMessageAsync(
        Func<int, Task> behaviour, Dictionary<string, string>? settings = null)
    {
        var sender = new Scripted(behaviour);
        var app = new AuthHarness(database, settings, services => services.AddSingleton<IEmailSender>(sender));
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

    [Fact]
    public async Task A_hung_provider_is_cancelled_by_the_per_send_timeout_and_counts_as_a_failed_try()
    {
        // Lease of 2 s: the send budget is 1 s of real time. This provider waits until its token is cancelled.
        var settings = new Dictionary<string, string> { [OrderEmailService.LeaseKey] = "2" };
        await using var app = new AuthHarness(database, settings, services => services.AddSingleton<IEmailSender>(new HangingUntilCancelled()));
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        Expect(System.Net.HttpStatusCode.Created, await app.OrderAsync(customer, await app.NewAddressAsync(customer)));
        var service = app.Api.Services.GetRequiredService<OrderEmailService>();

        var started = DateTime.UtcNow;
        var written = await service.SendDueAsync(Token, [customer.Email]);
        var elapsed = DateTime.UtcNow - started;

        Assert.Equal(0, written);
        Assert.InRange(elapsed, TimeSpan.FromMilliseconds(500), TimeSpan.FromSeconds(30));   // the sweep came back: it was not blocked
        var state = await StateAsync(customer.Email);
        Assert.Equal((EmailStatus.Pending, 1), (state.Status, state.Attempts));              // first of five tries: still retryable
        Assert.Equal("TaskCanceledException", state.Error);
    }

    private sealed class HangingUntilCancelled : IEmailSender
    {
        public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken) =>
            await Task.Delay(Timeout.Infinite, cancellationToken);
    }

    [Fact]
    public async Task A_message_under_a_live_lease_is_not_taken_by_a_second_sweep()
    {
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var (app, sender, recipient) = await OneMessageAsync(call => call == 1 ? release.Task : Task.CompletedTask);
        await using var _ = app;
        var service = app.Api.Services.GetRequiredService<OrderEmailService>();

        var slow = service.SendDueAsync(Token, [recipient]);
        while (sender.Calls < 1) { await Task.Delay(20, Token); }
        app.Api.Clock.Advance(TimeSpan.FromMinutes(1));                // well inside the five-minute lease
        var second = await service.SendDueAsync(Token, [recipient]);
        release.SetResult();
        var first = await slow;

        Assert.Equal(0, second);
        Assert.Equal(1, first);
        Assert.Equal(1, sender.Calls);
        Assert.Equal((EmailStatus.Sent, 1), (await StateAsync(recipient)) is var s ? (s.Status, s.Attempts) : default);
    }

    [Fact]
    public async Task Stopping_the_application_mid_send_leaves_the_message_pending_and_it_is_sent_after_the_lease()
    {
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(Token);
        var (app, sender, recipient) = await OneMessageAsync(call =>
        {
            if (call == 1) { stop.Cancel(); throw new OperationCanceledException(stop.Token); }
            return Task.CompletedTask;
        });
        await using var _ = app;
        var service = app.Api.Services.GetRequiredService<OrderEmailService>();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => service.SendDueAsync(stop.Token, [recipient]));
        var mid = await StateAsync(recipient);
        Assert.Equal((EmailStatus.Pending, 1), (mid.Status, mid.Attempts));   // taken, not recorded: stays Pending under a lease
        Assert.Equal(0, await service.SendDueAsync(Token, [recipient]));      // still inside the lease: not taken again
        app.Api.Clock.Advance(TimeSpan.FromMinutes(6));
        Assert.Equal(1, await service.SendDueAsync(Token, [recipient]));      // the lease ended: sent (a possible duplicate, documented)
        var end = await StateAsync(recipient);
        Assert.Equal((EmailStatus.Sent, 2), (end.Status, end.Attempts));
        Assert.Equal(2, sender.Calls);
    }

    [Fact]
    public async Task A_failed_try_is_not_repeated_before_its_backoff_and_is_repeated_after_it()
    {
        var (app, sender, recipient) = await OneMessageAsync(call => call == 1 ? throw new InvalidOperationException("down") : Task.CompletedTask);
        await using var _ = app;
        var service = app.Api.Services.GetRequiredService<OrderEmailService>();

        Assert.Equal(0, await service.SendDueAsync(Token, [recipient]));
        var failed = await StateAsync(recipient);
        Assert.Equal((EmailStatus.Pending, 1, nameof(InvalidOperationException)), (failed.Status, failed.Attempts, failed.Error));
        app.Api.Clock.Advance(TimeSpan.FromSeconds(100));                      // backoff after the first failure is 3 minutes
        Assert.Equal(0, await service.SendDueAsync(Token, [recipient]));
        Assert.Equal(1, sender.Calls);
        app.Api.Clock.Advance(TimeSpan.FromMinutes(3));
        Assert.Equal(1, await service.SendDueAsync(Token, [recipient]));
        Assert.Equal((EmailStatus.Sent, 2), ((await StateAsync(recipient)) is var s ? (s.Status, s.Attempts) : default));
    }
}
