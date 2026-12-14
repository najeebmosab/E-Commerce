using ECommerce.Application.Abstractions;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Carts;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using CartEntity = ECommerce.Domain.Carts.Cart;
using CartItem = ECommerce.Domain.Carts.CartItem;

namespace ECommerce.Infrastructure.Carts;

/// <summary>
/// The caller's own cart. Every change locks the caller first, so two tabs or devices take turns. Stock is
/// only compared, never reserved (DEC-032); order placement is what takes it.
/// </summary>
internal sealed class CartService(AppDbContext db, CartPricer pricer, ICurrentUser caller, TimeProvider time)
    : ICartService
{
    private DateTime Now => time.GetUtcNow().UtcDateTime;

    public Task<Cart> PreviewAsync(GuestCartRequest request, string language, CancellationToken cancellationToken) =>
        pricer.PriceAsync(
            Combine(request.Items!).Select(line => new WantedLine(line.VariantId, line.Quantity, null)).ToList(),
            language, cancellationToken);

    public async Task<Cart> GetAsync(string language, CancellationToken cancellationToken)
    {
        var wanted = await db.CartItems.AsNoTracking()
            .Where(i => db.Carts.Any(c => c.Id == i.CartId && c.CustomerId == caller.UserId))
            .OrderBy(i => i.AddedAtUtc).ThenBy(i => i.VariantId)
            .Select(i => new WantedLine(i.VariantId, i.Quantity, i.UnitPriceSeen))
            .ToListAsync(cancellationToken);
        return await pricer.PriceAsync(wanted, language, cancellationToken);
    }

    public async Task<Result<Cart>> AddAsync(CartItemInput item, string language, CancellationToken cancellationToken)
    {
        var (variantId, quantity) = (item.VariantId!.Value, item.Quantity!.Value);
        var added = await WriteAsync<Done>(async () =>
        {
            var offers = await pricer.OffersAsync([variantId], language, cancellationToken);
            if (!offers.TryGetValue(variantId, out var offer) || !offer.WasEverOnSale)
            {
                return AppError.NotFound;
            }

            if (!offer.OnSale)
            {
                return AppError.CartItemUnavailable;
            }

            var cart = await CartAsync(cancellationToken);
            var line = cart.Items.Find(i => i.VariantId == variantId);
            if (line is null && cart.Items.Count >= CartLimits.MaxLines)
            {
                return CatalogSupport.Invalid([new FieldProblem("variantId", "out_of_range")]);
            }

            var total = (line?.Quantity ?? 0) + quantity;
            if (total > Math.Min(offer.Available, CartLimits.MaxQuantity))
            {
                return AppError.QuantityExceedsStock;
            }

            if (line is null)
            {
                line = new CartItem { VariantId = variantId, AddedAtUtc = Now };
                cart.Items.Add(line);
            }

            line.Quantity = total;
            line.UnitPriceSeen = offer.Price;
            await SaveAsync(cart, cancellationToken);
            return new Done();
        }, cancellationToken);
        return added.Failure is { } failure ? failure : await GetAsync(language, cancellationToken);
    }

    public async Task<Result<Cart>> SetQuantityAsync(
        int variantId, int quantity, string language, CancellationToken cancellationToken)
    {
        var set = await WriteAsync<Done>(async () =>
        {
            var cart = await CartAsync(cancellationToken);
            if (cart.Items.Find(i => i.VariantId == variantId) is not { } line)
            {
                return AppError.NotFound;
            }

            var offer = (await pricer.OffersAsync([variantId], language, cancellationToken))[variantId];
            if (quantity > offer.Available)
            {
                return AppError.QuantityExceedsStock;
            }

            line.Quantity = quantity;
            line.UnitPriceSeen = offer.Price;
            await SaveAsync(cart, cancellationToken);
            return new Done();
        }, cancellationToken);
        return set.Failure is { } failure ? failure : await GetAsync(language, cancellationToken);
    }

    public async Task<Cart> RemoveAsync(int variantId, string language, CancellationToken cancellationToken)
    {
        await WriteAsync<Done>(async () =>
        {
            var cart = await CartAsync(cancellationToken);
            if (cart.Items.Find(i => i.VariantId == variantId) is { } line)
            {
                cart.Items.Remove(line);
                db.CartItems.Remove(line);
                await SaveAsync(cart, cancellationToken);
            }

            return new Done();
        }, cancellationToken);
        return await GetAsync(language, cancellationToken);
    }

    /// <summary>T9: quantities are added, capped at the stock, and the key is kept so that a repeat adds nothing.</summary>
    public async Task<Result<CartMergeResult>> MergeAsync(
        CartMergeRequest request, string language, CancellationToken cancellationToken)
    {
        var key = request.MergeKey!.Value;
        if (key == Guid.Empty)
        {
            return CatalogSupport.Invalid([new FieldProblem("mergeKey", "required")]);
        }

        var guest = Combine(request.Items!);
        var merged = await WriteAsync<List<MergeAdjustment>>(async () =>
        {
            var adjustments = new List<MergeAdjustment>();
            var cart = await CartAsync(cancellationToken);
            if (cart.LastMergeKey == key)
            {
                return adjustments;
            }

            var offers = await pricer.OffersAsync(
                guest.Select(line => line.VariantId).ToList(), language, cancellationToken);
            var now = Now;
            var position = 0;
            foreach (var (variantId, quantity) in guest)
            {
                var offer = offers.GetValueOrDefault(variantId);
                var line = cart.Items.Find(i => i.VariantId == variantId);
                if (offer is null || offer.Available == 0
                    || (line is null && cart.Items.Count >= CartLimits.MaxLines))
                {
                    // A line the account already had stays, and is shown as unavailable.
                    adjustments.Add(new MergeAdjustment(
                        variantId, offer?.Name ?? "", MergeReasons.Removed, line?.Quantity ?? 0));
                    continue;
                }

                var wanted = (line?.Quantity ?? 0) + quantity;
                var kept = Math.Min(wanted, Math.Min(offer.Available, CartLimits.MaxQuantity));
                if (kept < wanted)
                {
                    adjustments.Add(new MergeAdjustment(variantId, offer.Name, MergeReasons.Capped, kept));
                }

                if (line is null)
                {
                    // A moment apart, so that the guest's order of lines is kept.
                    line = new CartItem
                    {
                        VariantId = variantId,
                        AddedAtUtc = now.AddMilliseconds(position++),
                        UnitPriceSeen = offer.Price,
                    };
                    cart.Items.Add(line);
                }

                line.Quantity = kept;
            }

            cart.LastMergeKey = key;
            await SaveAsync(cart, cancellationToken);
            return adjustments;
        }, cancellationToken);
        return merged.Failure is { } failure
            ? failure
            : new CartMergeResult(await GetAsync(language, cancellationToken), merged.Value!);
    }

    private Task<Result<T>> WriteAsync<T>(Func<Task<Result<T>>> work, CancellationToken cancellationToken) =>
        db.InTransactionAsync(async () =>
        {
            await db.LockUserAsync(caller.UserId, cancellationToken);
            return await work();
        }, cancellationToken);

    private async Task<CartEntity> CartAsync(CancellationToken cancellationToken)
    {
        var cart = await db.Carts.Include(c => c.Items)
            .SingleOrDefaultAsync(c => c.CustomerId == caller.UserId, cancellationToken);
        if (cart is null)
        {
            cart = new CartEntity { CustomerId = caller.UserId, UpdatedAtUtc = Now };
            db.Carts.Add(cart);
        }

        return cart;
    }

    private Task SaveAsync(CartEntity cart, CancellationToken cancellationToken)
    {
        cart.UpdatedAtUtc = Now;
        return db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>One entry per variant, in the order first named (one line per variant, BR-CART-02).</summary>
    private static List<(int VariantId, int Quantity)> Combine(IEnumerable<CartItemInput> items) =>
        items.GroupBy(i => i.VariantId!.Value)
            .Select(g => (g.Key, Math.Min(g.Sum(i => i.Quantity!.Value), CartLimits.MaxQuantity)))
            .ToList();
}
