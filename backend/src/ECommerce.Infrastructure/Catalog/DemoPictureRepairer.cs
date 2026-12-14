using System.Text.Json;
using ECommerce.Application.Features.Catalog;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Catalog.Media;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>
/// Corrects pictures that <c>expand-demo</c> added, from <c>repair.json</c> (built by
/// <c>tools/demo-catalog/build.mjs --repair</c>): a new drawing for a picture, a colour for a picture, or both.
///
/// Rows are changed in place, so their ids, order, primary mark and texts stay. No row and no earlier file is
/// deleted: a journal records what each row held, and <see cref="RollbackAsync"/> puts it back. Products that the
/// list does not name, the nine of <c>seed-demo</c> among them, are not read.
/// </summary>
public sealed class DemoPictureRepairer(
    AppDbContext db, ImageProcessor processor, IMediaStorage storage, AuditTrail audit)
{
    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
    };

    public async Task<(bool Succeeded, string Message)> RepairAsync(
        string folder, bool dryRun, CancellationToken cancellationToken)
    {
        var file = Path.Combine(folder, "repair.json");
        if (!File.Exists(file))
        {
            return (false, $"No repair.json in {Path.GetFullPath(folder)}. Run: node tools/demo-catalog/build.mjs --repair");
        }

        var items = JsonSerializer.Deserialize<List<Item>>(await File.ReadAllTextAsync(file, cancellationToken), Json)!;
        var journal = await ReadJournalAsync(folder, cancellationToken);

        // Everything is matched before anything is written.
        var planned = new List<(Item Item, int ImageId, int ProductId, int? ValueId)>();
        var problems = new List<string>();
        foreach (var item in items)
        {
            var found = await db.ProductImages.AsNoTracking()
                .Where(i => i.Translations.Any(t => t.LanguageCode == "en" && t.AltText == item.Alt)
                    && db.Products.Any(p => p.Id == i.ProductId
                        && p.Translations.Any(t => t.LanguageCode == "en" && t.Name == item.Product)))
                .Select(i => new { i.Id, i.ProductId })
                .ToListAsync(cancellationToken);
            if (found.Count != 1)
            {
                problems.Add($"{item.Alt}: {found.Count} pictures match.");
                continue;
            }

            int? valueId = null;
            if (item.Value is not null)
            {
                var productId = found[0].ProductId;
                var values = await db.ProductOptionValues.AsNoTracking()
                    .Where(v => v.ProductId == productId
                        && v.Translations.Any(t => t.LanguageCode == "en" && t.Name == item.Value))
                    .Select(v => v.Id).ToListAsync(cancellationToken);
                if (values.Count != 1)
                {
                    problems.Add($"{item.Alt}: {values.Count} option values are called {item.Value}.");
                    continue;
                }

                valueId = values[0];
            }

            if (item.File is not null && (Path.GetFileName(item.File) != item.File
                || !File.Exists(Path.Combine(folder, item.File))))
            {
                problems.Add($"{item.Alt}: the file {item.File} is missing.");
                continue;
            }

            planned.Add((item, found[0].Id, found[0].ProductId, valueId));
        }

        if (problems.Count > 0)
        {
            return (false, $"Refused, {problems.Count} problem(s):\n" + string.Join('\n', problems.Take(20)));
        }

        var ids = planned.Select(p => p.ImageId).ToList();
        var rows = await db.ProductImages.Where(i => ids.Contains(i.Id)).ToDictionaryAsync(i => i.Id, cancellationToken);
        // Done before: the row still holds what the journal says was put there.
        var todo = planned.Where(p => !(journal.TryGetValue(p.ImageId, out var entry)
            && rows[p.ImageId].StorageKey == entry.NewKey && rows[p.ImageId].OptionValueId == entry.NewValueId)).ToList();
        var plan = $"Pictures to redraw: {todo.Count(p => p.Item.File is not null)}. "
            + $"Colour links to set: {todo.Count(p => p.ValueId is not null && rows[p.ImageId].OptionValueId != p.ValueId)}. "
            + $"Already done: {planned.Count - todo.Count}.";
        if (dryRun)
        {
            return (true, "Dry run, nothing was written. " + plan);
        }

        foreach (var (item, imageId, productId, valueId) in todo)
        {
            var row = rows[imageId];
            var old = journal.GetValueOrDefault(imageId) is { } earlier && earlier.NewKey == row.StorageKey
                ? earlier.Old
                : new State(row.StorageKey, row.SizeBytes, row.Width, row.Height, row.OptionValueId);
            var (key, size, width, height) = (row.StorageKey, row.SizeBytes, row.Width, row.Height);
            if (item.File is not null)
            {
                var content = await File.ReadAllBytesAsync(Path.Combine(folder, item.File), cancellationToken);
                // The same checks and encoding as an upload.
                var processed = await processor.ProcessAsync(
                    new UploadedFile(item.File, "image/png", content), cancellationToken);
                if (processed.Failure is { } refused)
                {
                    return (false, $"{item.File} was refused: {refused.Error}. Run the command again after fixing it.");
                }

                var picture = processed.Value!;
                key = await storage.SaveAsync(picture.Content, cancellationToken);
                (size, width, height) = (picture.Content.Length, picture.Width, picture.Height);
            }

            var value = valueId ?? row.OptionValueId;
            // Written before the row changes, so that a change can always be undone.
            journal[imageId] = new Entry(old, key, value);
            await WriteJournalAsync(folder, journal, cancellationToken);
            (row.StorageKey, row.SizeBytes, row.Width, row.Height, row.OptionValueId) = (key, size, width, height, value);
            audit.Add("product.image_repaired", "Product", productId, new { imageId });
            await db.SaveChangesAsync(cancellationToken);
        }

        return (true, "The pictures were corrected. The earlier files were kept. " + plan);
    }

    public async Task<(bool Succeeded, string Message)> RollbackAsync(
        string folder, CancellationToken cancellationToken)
    {
        var journal = await ReadJournalAsync(folder, cancellationToken);
        var ids = journal.Keys.ToList();
        var rows = await db.ProductImages.Where(i => ids.Contains(i.Id)).ToListAsync(cancellationToken);
        var (restored, skipped) = (0, 0);
        foreach (var row in rows)
        {
            var entry = journal[row.Id];
            // Changed since by someone else: left as it is.
            if (row.StorageKey != entry.NewKey)
            {
                skipped += row.StorageKey == entry.Old.Key ? 0 : 1;
                continue;
            }

            await using (var earlier = await storage.OpenAsync(entry.Old.Key, null, cancellationToken))
            {
                if (earlier is null)
                {
                    skipped++;
                    continue;
                }
            }

            var replaced = row.StorageKey;
            (row.StorageKey, row.SizeBytes, row.Width, row.Height, row.OptionValueId) =
                (entry.Old.Key, entry.Old.SizeBytes, entry.Old.Width, entry.Old.Height, entry.Old.ValueId);
            audit.Add("product.image_restored", "Product", row.ProductId, new { imageId = row.Id });
            await db.SaveChangesAsync(cancellationToken);
            if (replaced != entry.Old.Key)
            {
                storage.Delete(replaced);
            }

            restored++;
        }

        return (skipped == 0, $"Restored {restored} picture(s); {skipped} left as they are because they changed since "
            + "or their earlier file is gone.");
    }

    // One journal per database: a rehearsal elsewhere must not be read as progress here.
    private string JournalFile(string folder) =>
        Path.Combine(folder, $"journal-{db.Database.GetDbConnection().Database}.json");

    private async Task<Dictionary<int, Entry>> ReadJournalAsync(string folder, CancellationToken cancellationToken) =>
        File.Exists(JournalFile(folder))
            ? JsonSerializer.Deserialize<Dictionary<int, Entry>>(
                await File.ReadAllTextAsync(JournalFile(folder), cancellationToken), Json)!
            : [];

    private async Task WriteJournalAsync(
        string folder, Dictionary<int, Entry> journal, CancellationToken cancellationToken)
    {
        var file = JournalFile(folder);
        await File.WriteAllTextAsync(file + ".part", JsonSerializer.Serialize(journal, Json), cancellationToken);
        File.Move(file + ".part", file, overwrite: true);
    }

    private sealed record Item(string Product, string Alt, string? File, string? Value);

    private sealed record State(string Key, int SizeBytes, int Width, int Height, int? ValueId);

    private sealed record Entry(State Old, string NewKey, int? NewValueId);
}
