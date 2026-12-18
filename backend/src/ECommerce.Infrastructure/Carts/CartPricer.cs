using ECommerce.Application.Features.Carts;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Domain.Common;
using ECommerce.Domain.Orders;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Carts;

/// <param name="Seen">The unit price the customer last saw; unknown for a guest.</param>
internal sealed record WantedLine(int VariantId, int Quantity, decimal? Seen);

/// <summary>What the database says about a variant now.</summary>
internal sealed record Offer(
    int VariantId, decimal Price, bool OnSale, bool WasEverOnSale, int Stock, string Slug, string Name,
    string? Options, ProductImageView? Image, string? ImageKey = null)
{
    /// <summary>How many can be bought now.</summary>
    public int Available => OnSale ? Stock : 0;
}

/// <summary>The one place a cart is priced, for guests and customers alike.</summary>
internal sealed class CartPricer(AppDbContext db)
{
    public async Task<Dictionary<int, Offer>> OffersAsync(
        IReadOnlyCollection<int> variantIds, string language, CancellationToken cancellationToken)
    {
        const string english = LanguageCodes.English;
        // One command: the variants with their product, stock, names and picture.
        var rows = await db.ProductVariants.AsNoTracking()
            .Where(v => variantIds.Contains(v.Id))
            .Join(db.Products, v => v.ProductId, p => p.Id, (v, p) => new { Variant = v, Product = p })
            .Select(row => new
            {
                row.Variant.Id,
                row.Variant.Price,
                row.Variant.IsActive,
                row.Product.Status,
                row.Product.PublishedAtUtc,
                row.Product.Slug,
                Stock = db.InventoryItems.Where(i => i.VariantId == row.Variant.Id).Select(i => i.Quantity).FirstOrDefault(),
                Name = db.ProductTranslations
                        .Where(t => t.ProductId == row.Product.Id && t.LanguageCode == language)
                        .Select(t => t.Name).FirstOrDefault()
                    ?? db.ProductTranslations
                        .Where(t => t.ProductId == row.Product.Id && t.LanguageCode == english)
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
                Image = db.ProductImages.Where(i => i.ProductId == row.Product.Id)
                    .OrderByDescending(i => i.OptionValueId != null
                        && (i.OptionValueId == row.Variant.Option1ValueId || i.OptionValueId == row.Variant.Option2ValueId))
                    .ThenByDescending(i => i.IsPrimary).ThenBy(i => i.SortOrder).ThenBy(i => i.Id)
                    .Select(i => new
                    {
                        i.Id, i.StorageKey, i.Width, i.Height, i.OptionValueId, i.IsPrimary,
                        Alt = i.Translations.Where(t => t.LanguageCode == language).Select(t => t.AltText).FirstOrDefault()
                            ?? i.Translations.Where(t => t.LanguageCode == english).Select(t => t.AltText).FirstOrDefault(),
                    })
                    .FirstOrDefault(),
            })
            .ToListAsync(cancellationToken);

        return rows.ToDictionary(row => row.Id, row =>
        {
            var onSale = row.Status == ProductStatus.Published && row.IsActive;
            // A draft is nobody's business yet: only what has been published is named.
            var known = row.PublishedAtUtc is not null;
            var name = known ? row.Name ?? row.Slug : "";
            var options = string.Join(" / ", new[] { row.First, row.Second }.OfType<string>());
            return new Offer(
                row.Id,
                known ? row.Price : 0,
                onSale,
                known,
                row.Stock,
                known ? row.Slug : "",
                name,
                known && options.Length > 0 ? options : null,
                known && row.Image is { } image
                    ? new ProductImageView(
                        image.Id, MediaUrl.For(image.StorageKey), image.Alt ?? name, image.Width, image.Height,
                        image.OptionValueId, image.IsPrimary)
                    : null,
                known ? row.Image?.StorageKey : null);
        });
    }

    /// <summary>The customer's own cart, as it stands now.</summary>
    public async Task<Cart> PriceCustomerCartAsync(Guid customerId, string language, CancellationToken cancellationToken)
    {
        var wanted = await db.CartItems.AsNoTracking()
            .Where(i => db.Carts.Any(c => c.Id == i.CartId && c.CustomerId == customerId))
            .OrderBy(i => i.AddedAtUtc).ThenBy(i => i.VariantId)
            .Select(i => new WantedLine(i.VariantId, i.Quantity, i.UnitPriceSeen))
            .ToListAsync(cancellationToken);
        return await PriceAsync(wanted, language, cancellationToken);
    }

    /// <summary>Lines in the order given. A variant that does not exist has no line.</summary>
    public async Task<Cart> PriceAsync(
        IReadOnlyList<WantedLine> wanted, string language, CancellationToken cancellationToken)
    {
        var offers = wanted.Count == 0
            ? []
            : await OffersAsync(wanted.Select(w => w.VariantId).ToList(), language, cancellationToken);
        var lines = wanted.Where(w => offers.ContainsKey(w.VariantId)).Select(w => Line(w, offers[w.VariantId])).ToList();
        var subtotal = lines.Sum(line => line.LineTotal);

        var store = await db.StoreSettings.AsNoTracking()
            .Select(s => new { s.DeliveryFee, s.FreeDeliveryThreshold })
            .SingleAsync(cancellationToken);
        // The same rule as an order (BR-CHK-03): there the discount comes off first.
        var fee = OrderMoney.DeliveryFee(subtotal, 0, store.DeliveryFee, store.FreeDeliveryThreshold);
        decimal? remaining = subtotal > 0 && store.FreeDeliveryThreshold is { } target && subtotal < target
            ? target - subtotal
            : null;
        var canCheckout = lines.Count > 0
            && lines.All(line => line.Issue is CartIssues.None or CartIssues.PriceChanged);
        return new Cart(lines, subtotal, fee, remaining, subtotal + fee, canCheckout);
    }

    private static CartLine Line(WantedLine wanted, Offer offer)
    {
        var changed = offer.WasEverOnSale && wanted.Seen is { } seen && seen != offer.Price ? wanted.Seen : null;
        var issue = offer.Available == 0 ? CartIssues.Unavailable
            : wanted.Quantity > offer.Available ? CartIssues.QuantityCapped
            : changed is not null ? CartIssues.PriceChanged
            : CartIssues.None;
        return new CartLine(
            offer.VariantId, offer.Slug, offer.Name, offer.Options, offer.Image, offer.Price, changed,
            wanted.Quantity, offer.Available,
            issue == CartIssues.Unavailable ? 0 : offer.Price * wanted.Quantity,
            issue);
    }
}
