using ECommerce.Application.Features.Administration;

namespace ECommerce.Infrastructure.Administration;

/// <summary>
/// A short, bounded, in-process cache of the administration dashboard summary (performance audit, dashboard
/// optimisation). The summary is the same for every administrator and depends only on the language of the request, so
/// there are at most three entries; it is never exposed to anyone but the administration controller that asks for it.
/// Concurrent misses for one language wait for one database run (single flight). The figures may therefore be up to
/// <c>Dashboard:CacheSeconds</c> (default 30) old; 0 turns the cache off. Nothing financial is read from here by any
/// other part of the system: orders, payments and refunds always use the database.
/// </summary>
internal sealed class DashboardSummaryCache(TimeProvider time, int seconds)
{
    private sealed record Entry(DashboardSummary Value, DateTimeOffset ExpiresAt);

    private sealed class Slot
    {
        public readonly SemaphoreSlim Gate = new(1, 1);
        /// <summary>One immutable reference, so a reader never sees a value with another entry's expiry.</summary>
        public Entry? Current;
    }

    private readonly Dictionary<string, Slot> slots = [];

    public bool Enabled => seconds > 0;

    private Slot SlotOf(string language)
    {
        lock (slots)
        {
            if (!slots.TryGetValue(language, out var slot))
            {
                // The language is one of three supported codes (RequestLanguage), so this stays tiny.
                slots[language] = slot = new Slot();
            }

            return slot;
        }
    }

    public async Task<DashboardSummary> GetOrAddAsync(
        string language, Func<Task<DashboardSummary>> load, CancellationToken cancellationToken)
    {
        if (!Enabled)
        {
            return await load();
        }

        var slot = SlotOf(language);
        if (Fresh(slot) is { } hit)
        {
            return hit;
        }

        await slot.Gate.WaitAsync(cancellationToken);
        try
        {
            if (Fresh(slot) is { } again)
            {
                return again;
            }

            var summary = await load();
            Volatile.Write(ref slot.Current, new Entry(summary, time.GetUtcNow().AddSeconds(seconds)));
            return summary;
        }
        finally
        {
            slot.Gate.Release();
        }
    }

    private DashboardSummary? Fresh(Slot slot)
    {
        var entry = Volatile.Read(ref slot.Current);
        return entry is not null && time.GetUtcNow() < entry.ExpiresAt ? entry.Value : null;
    }
}
