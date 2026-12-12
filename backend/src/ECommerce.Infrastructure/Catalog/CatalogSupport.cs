using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Common;
using ECommerce.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>What the catalog services share: validation of names, translations and transactions.</summary>
internal static class CatalogSupport
{
    private static readonly string[] Languages = [LanguageCodes.English, LanguageCodes.Arabic, LanguageCodes.Hebrew];

    /// <summary>
    /// The filled-in languages of a text, trimmed. English is required when <paramref name="englishRequired"/>;
    /// an empty field means "no translation".
    /// </summary>
    public static Dictionary<string, string> Texts(
        List<FieldProblem> problems, string field, LocalizedText? text, int maxLength, bool englishRequired = true)
    {
        var values = new[] { text?.En, text?.Ar, text?.He };
        var result = new Dictionary<string, string>(StringComparer.Ordinal);
        for (var i = 0; i < Languages.Length; i++)
        {
            var value = values[i]?.Trim();
            if (string.IsNullOrEmpty(value))
            {
                if (i == 0 && englishRequired)
                {
                    problems.Add(new FieldProblem($"{field}.{Languages[i]}", "required"));
                }
            }
            else if (value.Length > maxLength)
            {
                problems.Add(new FieldProblem($"{field}.{Languages[i]}", "too_long"));
            }
            else
            {
                result[Languages[i]] = value;
            }
        }

        return result;
    }

    /// <summary>All three languages, for the editing screens.</summary>
    public static LocalizedText ToText<T>(IEnumerable<T> translations, Func<T, string> language, Func<T, string?> value)
    {
        var byLanguage = translations.ToDictionary(language, value, StringComparer.Ordinal);
        return new LocalizedText
        {
            En = byLanguage.GetValueOrDefault(LanguageCodes.English),
            Ar = byLanguage.GetValueOrDefault(LanguageCodes.Arabic),
            He = byLanguage.GetValueOrDefault(LanguageCodes.Hebrew),
        };
    }

    /// <summary>The wanted language, otherwise English (BR-L10N-01).</summary>
    public static string? Pick<T>(
        IReadOnlyCollection<T> translations, string wanted, Func<T, string> language, Func<T, string?> value)
        where T : class
    {
        string? Find(string code) => translations.FirstOrDefault(t => language(t) == code) is { } found ? value(found) : null;
        return Find(wanted) ?? Find(LanguageCodes.English);
    }

    public static string Version(byte[] rowVersion) => Convert.ToBase64String(rowVersion);

    /// <summary>
    /// Makes the next save succeed only if the row still has the version the caller saw, and makes sure
    /// that the row itself is written, so that a change to its translations alone is also checked.
    /// </summary>
    public static bool ExpectVersion<T>(AppDbContext db, T entity, string? version, List<FieldProblem> problems)
        where T : class
    {
        if (string.IsNullOrEmpty(version))
        {
            problems.Add(new FieldProblem("rowVersion", "required"));
            return false;
        }

        var bytes = new byte[8];
        if (!Convert.TryFromBase64String(version, bytes, out var written) || written != bytes.Length)
        {
            problems.Add(new FieldProblem("rowVersion", "invalid_format"));
            return false;
        }

        db.Entry(entity).Property("RowVersion").OriginalValue = bytes;
        return true;
    }

    public static Failure Invalid(List<FieldProblem> problems) => new(AppError.ValidationFailed, problems);

    public static bool Violates(DbUpdateException exception, string constraint) =>
        exception.InnerException is SqlException { Number: 2601 or 2627 } sql
        && sql.Message.Contains(constraint, StringComparison.Ordinal);

    /// <summary>
    /// Runs the work in one transaction, through the execution strategy that retries transient errors and
    /// deadlocks. A failed result, or a row that changed underneath, rolls everything back.
    /// </summary>
    public static Task<Result<T>> InTransactionAsync<T>(
        this AppDbContext db, Func<Task<Result<T>>> work, CancellationToken cancellationToken,
        bool lockCatalog = false) =>
        db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
            try
            {
                if (lockCatalog)
                {
                    await db.Database.ExecuteSqlRawAsync(CatalogLock, cancellationToken);
                }

                var result = await work();
                if (result.Failure is null)
                {
                    await transaction.CommitAsync(cancellationToken);
                }

                return result;
            }
            catch (DbUpdateConcurrencyException)
            {
                return AppError.ConcurrencyConflict;
            }
        });

    // One writer of the category tree, of brand use and of product addresses at a time, until its
    // transaction ends. These are rare administrator actions, and waiting in line cannot deadlock the
    // way range locks do. Taken before any row lock.
    private const string CatalogLock = """
        DECLARE @result int;
        EXEC @result = sp_getapplock @Resource = N'catalog', @LockMode = N'Exclusive',
            @LockOwner = N'Transaction', @LockTimeout = 15000;
        IF @result < 0 THROW 50000, 'The catalog lock could not be taken.', 1;
        """;
}
