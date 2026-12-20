using System.Text;
using ECommerce.Infrastructure.Orders;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

/// <summary>Several instances of the application sweep the same e-mail outbox (performance audit round 3, multi-instance).</summary>
public class OutboxConcurrencyTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Sweeps_running_at_once_write_each_message_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var customers = new List<Account>();
        for (var i = 0; i < 6; i++)
        {
            var (customer, _) = await app.ShopperAsync(admin, price: 100m);
            Expect(System.Net.HttpStatusCode.Created, await app.OrderAsync(customer, await app.NewAddressAsync(customer)));
            customers.Add(customer);
        }

        var recipients = customers.Select(c => c.Email).ToList();
        var service = app.Api.Services.GetRequiredService<OrderEmailService>();
        await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => service.SendDueAsync(Token, recipients)));

        foreach (var customer in customers)
        {
            var written = app.MailFiles()
                .Count(file => File.ReadAllText(file, Encoding.UTF8).Contains($"To: {customer.Email}\r\n", StringComparison.Ordinal));
            Assert.Equal(1, written);
        }
    }
}
