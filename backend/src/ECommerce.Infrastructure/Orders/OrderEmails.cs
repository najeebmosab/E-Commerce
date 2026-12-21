using System.Globalization;
using System.Text;
using ECommerce.Application.Abstractions;
using ECommerce.Domain.Common;
using ECommerce.Domain.Notifications;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Identity;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ECommerce.Infrastructure.Orders;

/// <summary>
/// The words of an order e-mail in the language the order was placed in. It carries the order number, what was
/// bought, the total and a link: never a payment reference, a signature, a token or an address.
/// </summary>
internal static class OrderEmailText
{
    public static EmailMessage Compose(Order order, EmailType type, string baseUrl)
    {
        var language = order.LanguageCode;
        var (subject, intro) = Headline(language, type, order.OrderNumber);
        var text = new StringBuilder();
        text.Append(intro).Append("\r\n\r\n");
        foreach (var item in order.Items.OrderBy(i => i.Id))
        {
            var name = OrderReader.Pick(language, item.ProductNameEn, item.ProductNameAr, item.ProductNameHe)!;
            var options = OrderReader.Pick(language, item.OptionsEn, item.OptionsAr, item.OptionsHe);
            text.Append("- ").Append(name);
            if (!string.IsNullOrEmpty(options))
            {
                text.Append(" (").Append(options).Append(')');
            }

            text.Append(" x ").Append(item.Quantity.ToString(CultureInfo.InvariantCulture)).Append("\r\n");
        }

        text.Append("\r\n").Append(Label(language, "total")).Append(": ILS ")
            .Append(order.GrandTotal.ToString("0.00", CultureInfo.InvariantCulture)).Append("\r\n");
        text.Append(Label(language, "method")).Append(": ").Append(Method(language, order.PaymentMethod)).Append("\r\n");
        if (!string.IsNullOrWhiteSpace(baseUrl))
        {
            text.Append("\r\n").Append(baseUrl.TrimEnd('/')).Append("/orders/")
                .Append(Uri.EscapeDataString(order.OrderNumber)).Append("\r\n");
        }

        return new EmailMessage(order.CustomerEmail, subject, text.ToString());
    }

    private static (string Subject, string Intro) Headline(string language, EmailType type, string number) =>
        (language, type) switch
        {
            (LanguageCodes.Arabic, EmailType.OrderConfirmed) => ($"تم تأكيد طلبك {number}", "شكرًا لك. تم تأكيد طلبك وسنجهّزه قريبًا."),
            (LanguageCodes.Arabic, EmailType.OrderShipped) => ($"تم شحن طلبك {number}", "طلبك في الطريق إليك."),
            (LanguageCodes.Arabic, EmailType.OrderDelivered) => ($"تم تسليم طلبك {number}", "تم تسليم طلبك. نأمل أن يعجبك."),
            (LanguageCodes.Arabic, _) => ($"تم إلغاء طلبك {number}", "تم إلغاء طلبك. إن كنت قد دفعت فسيتم استرداد المبلغ."),
            (LanguageCodes.Hebrew, EmailType.OrderConfirmed) => ($"ההזמנה {number} אושרה", "תודה. ההזמנה שלכם אושרה ונכין אותה בקרוב."),
            (LanguageCodes.Hebrew, EmailType.OrderShipped) => ($"ההזמנה {number} נשלחה", "ההזמנה שלכם בדרך אליכם."),
            (LanguageCodes.Hebrew, EmailType.OrderDelivered) => ($"ההזמנה {number} נמסרה", "ההזמנה שלכם נמסרה. מקווים שתיהנו."),
            (LanguageCodes.Hebrew, _) => ($"ההזמנה {number} בוטלה", "ההזמנה שלכם בוטלה. אם שילמתם, התשלום יוחזר."),
            (_, EmailType.OrderConfirmed) => ($"Your order {number} is confirmed", "Thank you. Your order is confirmed and we will prepare it soon."),
            (_, EmailType.OrderShipped) => ($"Your order {number} was shipped", "Your order is on its way to you."),
            (_, EmailType.OrderDelivered) => ($"Your order {number} was delivered", "Your order was delivered. We hope you enjoy it."),
            _ => ($"Your order {number} was cancelled", "Your order was cancelled. If you paid, the payment will be refunded."),
        };

    private static string Label(string language, string key) =>
        (language, key) switch
        {
            (LanguageCodes.Arabic, "total") => "الإجمالي",
            (LanguageCodes.Arabic, _) => "طريقة الدفع",
            (LanguageCodes.Hebrew, "total") => "סה״כ",
            (LanguageCodes.Hebrew, _) => "אמצעי תשלום",
            (_, "total") => "Total",
            _ => "Payment method",
        };

    private static string Method(string language, PaymentMethod method) =>
        (language, method) switch
        {
            (LanguageCodes.Arabic, PaymentMethod.CashOnDelivery) => "الدفع عند الاستلام",
            (LanguageCodes.Arabic, _) => "دفع إلكتروني (تجريبي)",
            (LanguageCodes.Hebrew, PaymentMethod.CashOnDelivery) => "מזומן במסירה",
            (LanguageCodes.Hebrew, _) => "תשלום אלקטרוני (הדגמה)",
            (_, PaymentMethod.CashOnDelivery) => "Cash on delivery",
            _ => "Electronic payment (demo)",
        };
}

/// <summary>
/// Sends the pending order messages (D2): each is written to the local .eml folder by the development sender. A
/// message is tried again later if writing fails, and given up after five tries (a take counts as a try). Delivery is
/// AT LEAST ONCE, not exactly once: a message is taken with a lease so two instances do not write it at the same time,
/// but it can still be written twice if the process stops after sending and before recording it, if a send outlives the
/// lease, or if recording fails. Exactly-once delivery would need a provider-side idempotency key (the message Id) and
/// a recipient that deduplicates; the development sender writes a file, where a duplicate is a second file.
/// </summary>
public sealed partial class OrderEmailService(
    IServiceScopeFactory scopes, TimeProvider clock, IConfiguration configuration, IHostEnvironment environment, ILogger<OrderEmailService> logger)
    : BackgroundService
{
    public const string IntervalKey = "Email:OutboxSweepSeconds";
    public const string LeaseKey = "Email:OutboxLeaseSeconds";
    private const int DefaultLeaseSeconds = 300;
    private const int BatchSize = 20;
    private const int MaxAttempts = 5;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(configuration.GetValue(IntervalKey, 15)));
        // The first run is one interval after the start, so that starting the application never writes
        // messages that another instance of it was about to write.
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await SendDueAsync(stoppingToken);
            }
            catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
            {
                LogFailed(exception);
            }
        }
    }

    /// <param name="onlyRecipients">Limits the run to these addresses. Only tests that share one database use it.</param>
    /// <returns>The number of messages written.</returns>
    public async Task<int> SendDueAsync(CancellationToken cancellationToken, IReadOnlyCollection<string>? onlyRecipients = null)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var sender = scope.ServiceProvider.GetRequiredService<IEmailSender>();
        var baseUrl = scope.ServiceProvider.GetRequiredService<IOptions<AccountOptions>>().Value.PublicBaseUrl;
        var now = clock.GetUtcNow().UtcDateTime;
        // The lease is configurable only so that the timeout can be tested in seconds; the default is five minutes. A send is
        // cancelled 30 s before the lease ends (or at half of a short lease).
        // Clamped: at least 30 s in Production (a shorter lease would cancel real sends), at least 2 s elsewhere (tests), at most one hour.
        var leaseSeconds = Math.Clamp(configuration.GetValue(LeaseKey, DefaultLeaseSeconds), environment.IsProduction() ? 30 : 2, 3600);
        var claimLease = TimeSpan.FromSeconds(leaseSeconds);
        var sendBudget = leaseSeconds > 60 ? claimLease - TimeSpan.FromSeconds(30) : claimLease / 2;

        var query = db.EmailOutbox.Where(m => m.Status == EmailStatus.Pending && m.NextAttemptAtUtc <= now);
        if (onlyRecipients is not null)
        {
            query = query.Where(m => onlyRecipients.Contains(m.RecipientEmail));
        }

        var due = await query.OrderBy(m => m.Id).Take(BatchSize).ToListAsync(cancellationToken);
        var written = 0;
        foreach (var message in due)
        {
            // Another instance may be sweeping the same outbox: take the message first, with a lease on its next attempt time
            // (no new column). The lease starts when the message is taken, not when the sweep began, and the take counts as
            // an attempt, so a message that crashes the process or never returns still reaches Failed. The instance whose
            // update changes a row writes the message; the others skip it.
            var dueAt = message.NextAttemptAtUtc;
            var leaseEnds = clock.GetUtcNow().UtcDateTime + claimLease;
            var taken = await db.EmailOutbox
                .Where(m => m.Id == message.Id && m.Status == EmailStatus.Pending && m.NextAttemptAtUtc == dueAt)
                .ExecuteUpdateAsync(set => set.SetProperty(m => m.NextAttemptAtUtc, leaseEnds)
                    .SetProperty(m => m.AttemptCount, m => m.AttemptCount + 1), cancellationToken);
            if (taken == 0)
            {
                continue;
            }

            var attempts = message.AttemptCount + 1;
            string? error = null;
            try
            {
                var order = await db.Orders.AsNoTracking().Include(o => o.Items)
                    .SingleAsync(o => o.Id == message.OrderId, cancellationToken);
                // A hung provider must not hold the sweep, or the lease, past its end (review M3, Round 5).
                using var sendLimit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                sendLimit.CancelAfter(sendBudget);
                await sender.SendAsync(OrderEmailText.Compose(order, message.Type, baseUrl), sendLimit.Token);
            }
            catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
            {
                // Includes a provider timeout (TaskCanceledException while the application is not stopping).
                error = exception.GetType().Name;
                LogMessageFailed(message.Id, exception);
            }

            // The result is written only while this instance still holds the lease: a slow send that outlived it must not
            // overwrite what the instance that took over has recorded.
            var finished = clock.GetUtcNow().UtcDateTime;
            var retryAt = finished + TimeSpan.FromMinutes(Math.Pow(3, attempts));
            var final = attempts >= MaxAttempts ? EmailStatus.Failed : EmailStatus.Pending;
            var recorded = await db.EmailOutbox
                .Where(m => m.Id == message.Id && m.Status == EmailStatus.Pending && m.NextAttemptAtUtc == leaseEnds)
                .ExecuteUpdateAsync(set =>
                {
                    if (error is null)
                    {
                        set.SetProperty(m => m.Status, EmailStatus.Sent).SetProperty(m => m.SentAtUtc, finished).SetProperty(m => m.LastError, (string?)null);
                    }
                    else
                    {
                        set.SetProperty(m => m.Status, final).SetProperty(m => m.LastError, error).SetProperty(m => m.NextAttemptAtUtc, retryAt);
                    }
                }, cancellationToken);
            if (recorded > 0 && error is null)
            {
                written++;
            }
        }

        return written;
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Sending the pending order messages failed")]
    private partial void LogFailed(Exception exception);

    [LoggerMessage(Level = LogLevel.Warning, Message = "An order message could not be written (id {MessageId})")]
    private partial void LogMessageFailed(long messageId, Exception exception);
}
