using ECommerce.Application.Abstractions;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Application.Features.Inventory;
using ECommerce.Domain.Common;
using ECommerce.Domain.Inventory;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Inventory;

public sealed class InventoryService(
    AppDbContext db, AuditTrail audit, ICurrentUser caller, TimeProvider time, IStockWriter stock)
    : IInventoryService
{
    private const string UniqueRequest = "UX_StockMovements_ClientRequestId";

    private DateTime Now => time.GetUtcNow().UtcDateTime;

    public Task<InventoryPage> SearchAsync(InventoryQuery query, string language, CancellationToken cancellationToken) =>
        SearchAsync(query, language, emptiestFirst: false, cancellationToken);

    public async Task<IReadOnlyList<InventoryRow>> LowStockAsync(
        int count, string language, CancellationToken cancellationToken) =>
        (await SearchAsync(new InventoryQuery { Filter = InventoryQuery.Low, PageSize = count }, language,
            emptiestFirst: true, cancellationToken)).Items;

    private async Task<InventoryPage> SearchAsync(
        InventoryQuery query, string language, bool emptiestFirst, CancellationToken cancellationToken)
    {
        var threshold = await db.StoreSettings.AsNoTracking()
            .Select(s => s.LowStockThreshold).SingleAsync(cancellationToken);

        var found =
            from variant in db.ProductVariants.AsNoTracking()
            join item in db.InventoryItems on variant.Id equals item.VariantId
            select new { Variant = variant, item.Quantity };
        if (query.Q?.Trim() is { Length: > 0 } text)
        {
            found = found.Where(row => row.Variant.Sku.Contains(text)
                || db.ProductTranslations.Any(t => t.ProductId == row.Variant.ProductId && t.Name.Contains(text)));
        }

        // One command for the three figures, whichever filter is shown.
        var counts = await found.GroupBy(_ => 1)
            .Select(g => new
            {
                All = g.Count(),
                Low = g.Sum(row => row.Quantity <= threshold ? 1 : 0),
                Out = g.Sum(row => row.Quantity == 0 ? 1 : 0),
            })
            .SingleOrDefaultAsync(cancellationToken);
        var (all, low, outOfStock) = (counts?.All ?? 0, counts?.Low ?? 0, counts?.Out ?? 0);

        var total = all;
        if (query.Filter == InventoryQuery.Low)
        {
            found = found.Where(row => row.Quantity <= threshold);
            total = low;
        }
        else if (query.Filter == InventoryQuery.Out)
        {
            found = found.Where(row => row.Quantity == 0);
            total = outOfStock;
        }

        var pageSize = Math.Min(query.PageSize, ProductQuery.MaxPageSize);
        const string english = LanguageCodes.English;
        // Everything a row shows comes from this one command: each name is a lookup of a single text.
        var rows = await found
            .OrderBy(row => emptiestFirst ? row.Quantity : 0)
            .ThenBy(row => db.ProductTranslations
                    .Where(t => t.ProductId == row.Variant.ProductId && t.LanguageCode == language)
                    .Select(t => t.Name).FirstOrDefault()
                ?? db.ProductTranslations
                    .Where(t => t.ProductId == row.Variant.ProductId && t.LanguageCode == english)
                    .Select(t => t.Name).FirstOrDefault())
            .ThenBy(row => row.Variant.ProductId).ThenBy(row => row.Variant.Id)
            .Skip((query.Page - 1) * pageSize).Take(pageSize)
            .Select(row => new
            {
                row.Variant.Id,
                row.Variant.Sku,
                row.Variant.IsActive,
                row.Quantity,
                Name = db.ProductTranslations
                        .Where(t => t.ProductId == row.Variant.ProductId && t.LanguageCode == language)
                        .Select(t => t.Name).FirstOrDefault()
                    ?? db.ProductTranslations
                        .Where(t => t.ProductId == row.Variant.ProductId && t.LanguageCode == english)
                        .Select(t => t.Name).FirstOrDefault(),
                First = db.ProductOptionValueTranslations
                        .Where(t => t.OptionValueId == row.Variant.Option1ValueId && t.LanguageCode == language)
                        .Select(t => t.Name).FirstOrDefault()
                    ?? db.ProductOptionValueTranslations
                        .Where(t => t.OptionValueId == row.Variant.Option1ValueId && t.LanguageCode == english)
                        .Select(t => t.Name).FirstOrDefault(),
                Second = db.ProductOptionValueTranslations
                        .Where(t => t.OptionValueId == row.Variant.Option2ValueId && t.LanguageCode == language)
                        .Select(t => t.Name).FirstOrDefault()
                    ?? db.ProductOptionValueTranslations
                        .Where(t => t.OptionValueId == row.Variant.Option2ValueId && t.LanguageCode == english)
                        .Select(t => t.Name).FirstOrDefault(),
                // The picture of the variant's own choice (its colour), otherwise the product's main one.
                Image = db.ProductImages.Where(i => i.ProductId == row.Variant.ProductId)
                    .OrderByDescending(i => i.OptionValueId != null
                        && (i.OptionValueId == row.Variant.Option1ValueId || i.OptionValueId == row.Variant.Option2ValueId))
                    .ThenByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder).ThenBy(i => i.Id)
                    .Select(i => i.StorageKey).FirstOrDefault(),
            })
            .ToListAsync(cancellationToken);

        var items = rows.Select(row =>
        {
            var options = string.Join(" / ", new[] { row.First, row.Second }.OfType<string>());
            return new InventoryRow(
                row.Id,
                row.Name ?? "",
                options.Length == 0 ? null : options,
                row.Sku,
                row.Quantity,
                row.Quantity <= threshold,
                row.IsActive,
                row.Image is null ? null : MediaUrl.For(row.Image));
        }).ToList();

        return new InventoryPage(
            items, query.Page, pageSize, total, (total + pageSize - 1) / pageSize, threshold,
            new InventoryCounts(all, low, outOfStock));
    }

    /// <summary>T7: a relative change that cannot go below zero, its movement and its audit entry, or nothing.</summary>
    public async Task<Result<Movement>> AdjustAsync(
        int variantId, AdjustmentRequest request, CancellationToken cancellationToken)
    {
        var change = request.QuantityChange!.Value;
        var note = request.Note!.Trim();
        var key = request.ClientRequestId!.Value;
        var problems = new List<FieldProblem>();
        if (change == 0)
        {
            problems.Add(new FieldProblem("quantityChange", "not_allowed"));
        }

        if (note.Length == 0)
        {
            problems.Add(new FieldProblem("note", "required"));
        }

        if (key == Guid.Empty)
        {
            problems.Add(new FieldProblem("clientRequestId", "required"));
        }

        if (problems.Count > 0)
        {
            return CatalogSupport.Invalid(problems);
        }

        try
        {
            return await db.InTransactionAsync<Movement>(async () =>
            {
                if (await RepeatAsync(key, variantId, change, note, cancellationToken) is { } first)
                {
                    return first;
                }

                // One conditional, relative update: it neither overwrites another change nor goes below
                // zero, and it holds the row until the transaction ends.
                var now = Now;
                var after = await stock.ChangeAsync(variantId, change, now, cancellationToken);
                if (after is null)
                {
                    // The same request may have taken the last of the stock while this one waited.
                    if (await RepeatAsync(key, variantId, change, note, cancellationToken) is { } twin)
                    {
                        return twin;
                    }

                    return await db.InventoryItems.AnyAsync(i => i.VariantId == variantId, cancellationToken)
                        ? AppError.InsufficientStock
                        : AppError.NotFound;
                }

                db.StockMovements.Add(new StockMovement
                {
                    VariantId = variantId,
                    Type = StockMovementType.Adjustment,
                    QuantityChange = change,
                    QuantityAfter = after.Value,
                    ActorUserId = caller.ActorId,
                    Note = note,
                    ClientRequestId = key,
                    CreatedAtUtc = now,
                });
                audit.Add("inventory.adjusted", "ProductVariant", variantId,
                    new { quantityChange = change, quantityAfter = after.Value, note });
                await db.SaveChangesAsync(cancellationToken);
                return (await FindAsync(key, cancellationToken))!;
            }, cancellationToken);
        }
        catch (DbUpdateException exception) when (CatalogSupport.Violates(exception, UniqueRequest))
        {
            // The same request arrived twice at once. This copy was rolled back, stock change included.
            db.ChangeTracker.Clear();
            return (await RepeatAsync(key, variantId, change, note, cancellationToken))!;
        }
    }

    public async Task<Result<MovementPage>> ListMovementsAsync(
        int variantId, MovementQuery query, CancellationToken cancellationToken)
    {
        if (!await db.ProductVariants.AnyAsync(v => v.Id == variantId, cancellationToken))
        {
            return AppError.NotFound;
        }

        var found = db.StockMovements.AsNoTracking().Where(m => m.VariantId == variantId);
        var pageSize = Math.Min(query.PageSize, ProductQuery.MaxPageSize);
        var total = await found.CountAsync(cancellationToken);
        // By identifier, which follows the order in which the changes held the stock row, so that each
        // line's figure follows from the one below it.
        var items = await Describe(found.OrderByDescending(m => m.Id)
                .Skip((query.Page - 1) * pageSize).Take(pageSize))
            .ToListAsync(cancellationToken);
        return new MovementPage(items, query.Page, pageSize, total, (total + pageSize - 1) / pageSize);
    }

    /// <summary>
    /// The answer to a request identifier that has been used: its movement when the request is the same
    /// one, a refusal when it asks for anything else, and null when the identifier is new.
    /// </summary>
    private async Task<Result<Movement>?> RepeatAsync(
        Guid key, int variantId, int change, string note, CancellationToken cancellationToken)
    {
        var used = await db.StockMovements.AsNoTracking().Where(m => m.ClientRequestId == key)
            .Select(m => new { m.VariantId, m.QuantityChange, m.Note })
            .SingleOrDefaultAsync(cancellationToken);
        if (used is null)
        {
            return null;
        }

        // The reason is compared exactly, as stored: both are trimmed.
        if (used.VariantId != variantId || used.QuantityChange != change
            || !string.Equals(used.Note, note, StringComparison.Ordinal))
        {
            return AppError.IdempotencyKeyReused;
        }

        return (await FindAsync(key, cancellationToken))!;
    }

    private Task<Movement?> FindAsync(Guid key, CancellationToken cancellationToken) =>
        Describe(db.StockMovements.AsNoTracking().Where(m => m.ClientRequestId == key))
            .SingleOrDefaultAsync(cancellationToken);

    private IQueryable<Movement> Describe(IQueryable<StockMovement> movements) =>
        movements.Select(m => new Movement(
            m.Id,
            m.Type,
            m.QuantityChange,
            m.QuantityAfter,
            db.Orders.Where(o => o.Id == m.OrderId).Select(o => o.OrderNumber).FirstOrDefault(),
            db.Users.Where(u => u.Id == m.ActorUserId).Select(u => u.FullName).FirstOrDefault(),
            m.Note,
            m.CreatedAtUtc));
}
