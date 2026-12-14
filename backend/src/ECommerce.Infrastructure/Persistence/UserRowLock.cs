using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Persistence;

internal static class UserRowLock
{
    /// <summary>
    /// Makes one customer's writes wait for each other until the transaction ends. First in the lock order of
    /// docs/database/TRANSACTION_STRATEGY.md, so it cannot deadlock with what follows it.
    /// </summary>
    public static async Task LockUserAsync(this AppDbContext db, Guid userId, CancellationToken cancellationToken) =>
        _ = await db.Database
            .SqlQuery<Guid>($"SELECT Id AS [Value] FROM AspNetUsers WITH (UPDLOCK, ROWLOCK) WHERE Id = {userId}")
            .ToListAsync(cancellationToken);
}
