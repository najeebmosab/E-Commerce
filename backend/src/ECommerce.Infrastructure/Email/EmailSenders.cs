using System.Text;
using ECommerce.Application.Abstractions;
using Microsoft.Extensions.Logging;

namespace ECommerce.Infrastructure.Email;

/// <summary>Development and tests: each message becomes an .eml file in a local folder. Nothing leaves the machine.</summary>
public sealed class FileEmailSender(string folder, TimeProvider clock) : IEmailSender
{
    public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(folder);
        var now = clock.GetUtcNow();
        var subject = Convert.ToBase64String(Encoding.UTF8.GetBytes(message.Subject));
        var content = $"From: no-reply@tessel.example\r\nTo: {message.To.ReplaceLineEndings("")}\r\nSubject: =?utf-8?B?{subject}?=\r\n"
            + $"Date: {now:R}\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\n"
            + $"Content-Transfer-Encoding: 8bit\r\n\r\n{message.Body}";
        var path = Path.Combine(folder, $"{now:yyyyMMdd-HHmmss-fff}-{Guid.NewGuid():N}.eml");
        // Written under another name first, so a reader never sees half a message.
        await File.WriteAllTextAsync(path + ".tmp", content, cancellationToken);
        File.Move(path + ".tmp", path);
    }
}

/// <summary>Production has no delivery service in this project; the message is dropped, never written to disk.</summary>
public sealed partial class UnconfiguredEmailSender(ILogger<UnconfiguredEmailSender> logger) : IEmailSender
{
    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        LogDropped();
        return Task.CompletedTask;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "No e-mail delivery is configured; a message was not sent")]
    private partial void LogDropped();
}
