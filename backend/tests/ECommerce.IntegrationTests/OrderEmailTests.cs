using System.Text;
using ECommerce.Domain.Notifications;
using ECommerce.Infrastructure.Orders;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using static ECommerce.IntegrationTests.CartHarness;
using static ECommerce.IntegrationTests.CatalogHarness;
using static ECommerce.IntegrationTests.OrderHarness;

namespace ECommerce.IntegrationTests;

internal static class EmailHarness
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    /// <summary>Writes the customer's pending order messages, and returns what was written for them.</summary>
    public static async Task<List<(string Subject, string Body)>> WriteMessagesAsync(this AuthHarness app, Account customer)
    {
        await app.Api.Services.GetRequiredService<OrderEmailService>().SendDueAsync(Token, [customer.Email]);
        return app.MailFiles()
            .Select(file => File.ReadAllText(file, Encoding.UTF8))
            .Where(text => text.Contains($"To: {customer.Email}\r\n", StringComparison.Ordinal))
            .Select(text =>
            {
                var subject = text.Split("\r\n").First(line => line.StartsWith("Subject: ", StringComparison.Ordinal))["Subject: ".Length..];
                var encoded = subject["=?utf-8?B?".Length..^2];
                return (Encoding.UTF8.GetString(Convert.FromBase64String(encoded)), text[(text.IndexOf("\r\n\r\n", StringComparison.Ordinal) + 4)..]);
            })
            .ToList();
    }
}

/// <summary>Order e-mails (D2): written to the local mail folder, once per event, in the order's language, with no payment data.</summary>
public class OrderEmailTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Each_step_of_an_order_writes_one_message_once()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");

        var placed = await app.WriteMessagesAsync(customer);
        Assert.Single(placed);
        Assert.Contains(number, placed[0].Subject);
        Assert.Contains("confirmed", placed[0].Subject);
        Assert.Contains("Cash on delivery", placed[0].Body);
        Assert.Contains($"/orders/{number}", placed[0].Body);
        // Running again writes nothing more.
        Assert.Single(await app.WriteMessagesAsync(customer));

        await app.StatusSetAsync(admin, number, "Processing");
        await app.StatusSetAsync(admin, number, "Shipped");
        await app.StatusSetAsync(admin, number, "Delivered");
        var all = await app.WriteMessagesAsync(customer);

        Assert.Equal(3, all.Count);
        Assert.Contains(all, m => m.Subject.Contains("was shipped"));
        Assert.Contains(all, m => m.Subject.Contains("was delivered"));
        await using var db = app.Db();
        Assert.Equal(3, await db.EmailOutbox.CountAsync(m => m.RecipientEmail == customer.Email && m.Status == EmailStatus.Sent, Token));
    }

    [Fact]
    public async Task A_cancellation_is_written_once_however_many_times_it_is_asked_for()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");

        await app.AdminCancelAsync(admin, number, "Out of the way");
        await app.AdminCancelAsync(admin, number, "Again");
        await app.CancelAsync(customer, number);
        var written = await app.WriteMessagesAsync(customer);

        Assert.Equal(2, written.Count);
        Assert.Single(written, m => m.Subject.Contains("was cancelled"));
    }

    [Theory]
    [InlineData("ar", "تم تأكيد طلبك")]
    [InlineData("he", "אושרה")]
    public async Task The_message_is_in_the_language_the_order_was_placed_in(string language, string expected)
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var address = await app.NewAddressAsync(customer);
        var quote = await app.QuotedAsync(customer, null);
        Expect(System.Net.HttpStatusCode.Created, await app.PlaceAsync(customer, address, quote.Money("total"), language: language));

        var written = await app.WriteMessagesAsync(customer);

        Assert.Contains(expected, Assert.Single(written).Subject);
    }

    [Fact]
    public async Task A_payment_message_carries_no_payment_reference_signature_or_secret()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var order = await app.OrderedAsync(customer, await app.NewAddressAsync(customer), "Electronic");
        // Not confirmed until the payment is applied: nothing is written yet.
        Assert.Empty(await app.WriteMessagesAsync(customer));

        var number = order.Text("orderNumber");
        await app.PlayAsync(customer, await app.SessionAsync(customer, number), "success");
        var written = await app.WriteMessagesAsync(customer);

        var message = Assert.Single(written);
        Assert.Contains("Electronic payment", message.Body);
        foreach (var forbidden in new[] { "SIM-", "sim_", "signature", "X-SimPay", app.Api.GatewaySecret, "txn", "sessionReference" })
        {
            Assert.DoesNotContain(forbidden, message.Subject + message.Body, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public async Task A_message_the_store_has_switched_off_is_not_written()
    {
        await using var own = new TestDatabase();
        await own.InitializeAsync();
        await using var app = new AuthHarness(own);
        var admin = await app.NewAdminAsync();
        await using (var db = app.Db())
        {
            await db.StoreSettings.ExecuteUpdateAsync(s => s.SetProperty(x => x.NotifyOrderShipped, false), Token);
        }

        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        var number = (await app.OrderedAsync(customer, await app.NewAddressAsync(customer))).Text("orderNumber");
        await app.StatusSetAsync(admin, number, "Processing");
        await app.StatusSetAsync(admin, number, "Shipped");
        await app.StatusSetAsync(admin, number, "Delivered");

        var written = await app.WriteMessagesAsync(customer);

        Assert.Equal(2, written.Count);
        Assert.DoesNotContain(written, m => m.Subject.Contains("was shipped"));
    }

    [Fact]
    public async Task A_message_that_cannot_be_written_is_tried_again_later_and_given_up_after_five_tries()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var (customer, _) = await app.ShopperAsync(admin, price: 100m);
        // A file where the mail folder should be: nothing can be written.
        Directory.CreateDirectory(Path.GetDirectoryName(app.Api.MailFolder)!);
        await File.WriteAllTextAsync(app.Api.MailFolder, "blocked", Token);
        await app.OrderedAsync(customer, await app.NewAddressAsync(customer));

        Assert.Empty(await app.WriteMessagesAsync(customer));
        await using (var db = app.Db())
        {
            var row = await db.EmailOutbox.AsNoTracking().SingleAsync(m => m.RecipientEmail == customer.Email, Token);
            Assert.Equal((EmailStatus.Pending, 1), (row.Status, row.AttemptCount));
            Assert.DoesNotContain(customer.Email, row.LastError ?? "");
        }

        // Not yet due: nothing is tried.
        await app.WriteMessagesAsync(customer);
        await using (var db = app.Db())
        {
            Assert.Equal(1, (await db.EmailOutbox.AsNoTracking().SingleAsync(m => m.RecipientEmail == customer.Email, Token)).AttemptCount);
        }

        for (var attempt = 2; attempt <= 5; attempt++)
        {
            app.Api.Clock.Advance(TimeSpan.FromHours(6));
            await app.WriteMessagesAsync(customer);
        }

        await using (var db = app.Db())
        {
            var row = await db.EmailOutbox.AsNoTracking().SingleAsync(m => m.RecipientEmail == customer.Email, Token);
            Assert.Equal((EmailStatus.Failed, 5), (row.Status, row.AttemptCount));
        }

        // Given up: even with the folder back, it is not written.
        File.Delete(app.Api.MailFolder);
        app.Api.Clock.Advance(TimeSpan.FromDays(1));
        Assert.Empty(await app.WriteMessagesAsync(customer));
    }
}
