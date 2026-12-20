using System.Net;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.IntegrationTests;

/// <summary>Sign-out, refresh, deactivation and ordinary requests racing on one session (performance audit round 3).
/// Whatever the order, no request may fail with a server error and the session must end up closed.</summary>
public class SessionConcurrencyTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Signing_out_while_requests_and_refreshes_are_in_flight_ends_the_session_without_a_server_error()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();

        var work = new List<Task<Reply>>();
        for (var i = 0; i < 20; i++)
        {
            work.Add(app.MeAsync(account.AccessToken));
            work.Add(app.RefreshAsync(account.RefreshToken));
        }

        work.Add(app.SendAsync(HttpMethod.Post, "auth/logout", cookie: account.RefreshToken));
        var replies = await Task.WhenAll(work);

        Assert.All(replies, r => Assert.True((int)r.Status < 500, r.Body));
        // Every reply is one of the legal answers: served, superseded, or the session is over.
        Assert.All(replies, r => Assert.Contains(r.Status, new[] { HttpStatusCode.OK, HttpStatusCode.NoContent, HttpStatusCode.Unauthorized, HttpStatusCode.Conflict }));
        Assert.Equal("session_expired", (await app.MeAsync(account.AccessToken)).Code);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.RefreshAsync(account.RefreshToken)).Status);
        var rotated = replies.Where(r => r.RefreshToken is not null).Select(r => r.RefreshToken!).ToList();
        foreach (var token in rotated)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await app.RefreshAsync(token)).Status);
        }
    }

    [Fact]
    public async Task Deactivating_the_account_while_requests_are_in_flight_stops_them_at_the_next_request()
    {
        await using var app = new AuthHarness(database);
        var account = await app.NewCustomerAsync();

        var before = Enumerable.Range(0, 15).Select(_ => app.MeAsync(account.AccessToken)).ToList();
        await using (var db = app.Db())
        {
            await db.Users.Where(u => u.Email == account.Email)
                .ExecuteUpdateAsync(set => set.SetProperty(u => u.IsActive, false), Token);
        }

        var replies = await Task.WhenAll(before);
        Assert.All(replies, r => Assert.True(r.Status is HttpStatusCode.OK or HttpStatusCode.Unauthorized, r.Body));
        var after = await Task.WhenAll(Enumerable.Range(0, 15).Select(_ => app.MeAsync(account.AccessToken)));
        Assert.All(after, r => Assert.Equal(HttpStatusCode.Unauthorized, r.Status));
    }
}
