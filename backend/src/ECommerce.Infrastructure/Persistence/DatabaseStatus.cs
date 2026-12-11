using ECommerce.Application.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace ECommerce.Infrastructure.Persistence;

internal sealed partial class DatabaseStatus(AppDbContext db, ILogger<DatabaseStatus> logger) : IDatabaseStatus
{
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(5);

    public async Task<bool> IsReadyAsync(CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(Timeout);
        try
        {
            if ((await db.Database.GetPendingMigrationsAsync(timeout.Token)).Any())
            {
                LogNotReady("migrations are pending");
                return false;
            }

            var snapshot = await db.Database
                .SqlQuery<bool>($"SELECT is_read_committed_snapshot_on AS [Value] FROM sys.databases WHERE database_id = DB_ID()")
                .ToListAsync(timeout.Token);
            if (snapshot is not [true])
            {
                LogNotReady("READ_COMMITTED_SNAPSHOT is off");
                return false;
            }

            return true;
        }
        catch (Exception exception) when (!cancellationToken.IsCancellationRequested)
        {
            // The exception type is enough to diagnose; the message can name the server.
            LogNotReady(exception.GetType().Name);
            return false;
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Database is not ready: {Reason}")]
    private partial void LogNotReady(string reason);
}
