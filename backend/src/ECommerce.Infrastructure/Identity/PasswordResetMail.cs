using System.Buffers.Text;
using System.Text;
using System.Threading.Channels;
using ECommerce.Application.Abstractions;
using ECommerce.Domain.Common;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ECommerce.Infrastructure.Identity;

public sealed record PasswordResetJob(string Email, string? Language);

/// <summary>In memory on purpose: reset tokens are never written to the database.</summary>
public sealed class PasswordResetQueue
{
    private readonly Channel<PasswordResetJob> _jobs = Channel.CreateBounded<PasswordResetJob>(
        new BoundedChannelOptions(100) { FullMode = BoundedChannelFullMode.DropWrite });

    public void Enqueue(PasswordResetJob job) => _jobs.Writer.TryWrite(job);

    public IAsyncEnumerable<PasswordResetJob> ReadAllAsync(CancellationToken cancellationToken) =>
        _jobs.Reader.ReadAllAsync(cancellationToken);
}

/// <summary>Sends the reset link after the request has been answered.</summary>
public sealed partial class PasswordResetMailer(
    PasswordResetQueue queue,
    IServiceScopeFactory scopes,
    IOptions<AccountOptions> options,
    ILogger<PasswordResetMailer> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in queue.ReadAllAsync(stoppingToken))
        {
            try
            {
                await SendAsync(job, stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                LogFailed(exception);
            }
        }
    }

    private async Task SendAsync(PasswordResetJob job, CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = await users.FindByEmailAsync(job.Email);
        if (user is null || !user.IsActive)
        {
            return;
        }

        var token = await users.GeneratePasswordResetTokenAsync(user);
        var link = $"{options.Value.PublicBaseUrl.TrimEnd('/')}/reset-password"
            + $"?email={Uri.EscapeDataString(user.Email!)}&token={Base64Url.EncodeToString(Encoding.UTF8.GetBytes(token))}";
        var (subject, text) = (job.Language ?? user.PreferredLanguage) switch
        {
            LanguageCodes.Arabic => (
                "استعادة كلمة المرور",
                "استخدم الرابط التالي لاختيار كلمة مرور جديدة. يعمل مرة واحدة ولمدة ساعة. إن لم تطلب ذلك فتجاهل هذه الرسالة."),
            LanguageCodes.Hebrew => (
                "איפוס סיסמה",
                "השתמשו בקישור כדי לבחור סיסמה חדשה. הוא תקף לשימוש אחד ולמשך שעה. אם לא ביקשתם זאת, התעלמו מההודעה."),
            _ => (
                "Reset your password",
                "Use this link to choose a new password. It works once, for one hour. If you did not ask for it, ignore this message."),
        };

        await scope.ServiceProvider.GetRequiredService<IEmailSender>()
            .SendAsync(new EmailMessage(user.Email!, subject, $"{text}\r\n\r\n{link}\r\n"), cancellationToken);
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "A password reset message could not be sent")]
    private partial void LogFailed(Exception exception);
}
