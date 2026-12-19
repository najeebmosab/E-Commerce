using System.Globalization;

namespace ECommerce.Infrastructure.Administration;

/// <summary>
/// The reporting day of the store: a calendar day in Asia/Jerusalem (BR-DSH-01). Boundaries are worked out here,
/// once, from the time-zone rules, and handed to SQL as UTC half-open ranges, so a day is 23, 24 or 25 hours long
/// where the clocks change. Israel changes the clocks at 02:00, so local midnight always exists exactly once.
/// </summary>
internal sealed class ReportingDays
{
    private const string IanaId = "Asia/Jerusalem";
    private const string WindowsId = "Israel Standard Time";

    private readonly TimeZoneInfo zone = Find();

    private static TimeZoneInfo Find()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(IanaId);
        }
        catch (Exception exception) when (exception is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            // A host that knows the zone only by its Windows name. If both fail the dashboard cannot report
            // correctly, so this is allowed to fail loudly rather than guess a fixed offset.
            return TimeZoneInfo.FindSystemTimeZoneById(WindowsId);
        }
    }

    /// <summary>The local calendar date that contains this instant.</summary>
    public DateOnly DateOf(DateTime utc) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), zone));

    /// <summary>The instant a local day begins.</summary>
    public DateTime StartOfDayUtc(DateOnly day) =>
        TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(day.ToDateTime(TimeOnly.MinValue), DateTimeKind.Unspecified), zone);

    /// <summary>The <paramref name="count"/> days ending with the day that contains <paramref name="now"/>, oldest first.</summary>
    public IReadOnlyList<DateOnly> LastDays(DateTime nowUtc, int count)
    {
        var today = DateOf(nowUtc);
        return [.. Enumerable.Range(0, count).Select(i => today.AddDays(i - (count - 1)))];
    }

    public static string Format(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
