using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Catalog.Media;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>The pictures of a product (BR-CAT-05). One of them is the primary one as long as there is any.</summary>
public sealed class ImageService(
    AppDbContext db, ImageProcessor processor, IMediaStorage storage, AuditTrail audit, TimeProvider time)
    : IImageService
{
    private const string Target = "Product";

    public async Task<Result<AdminImage>> UploadAsync(int productId, NewImage image, CancellationToken cancellationToken)
    {
        // Checked before the picture is decoded, so that a refused request costs little. Checked again
        // under the lock, where the answer counts.
        if (!await db.Products.AnyAsync(p => p.Id == productId, cancellationToken))
        {
            return AppError.NotFound;
        }

        var problems = new List<FieldProblem>();
        var alt = CatalogSupport.Texts(problems, "alt", image.Alt, ImageLimits.AltLength);
        await CheckAsync(problems, productId, image.OptionValueId, adding: true, cancellationToken);
        if (problems.Count > 0)
        {
            return CatalogSupport.Invalid(problems);
        }

        var processed = await processor.ProcessAsync(image.File, cancellationToken);
        if (processed.Failure is { } refused)
        {
            return refused;
        }

        var picture = processed.Value!;
        var key = await storage.SaveAsync(picture.Content, cancellationToken);
        var kept = false;
        try
        {
            var result = await db.InTransactionAsync<AdminImage>(async () =>
            {
                if (await db.LockProductAsync(productId, cancellationToken) is null)
                {
                    return AppError.NotFound;
                }

                var late = new List<FieldProblem>();
                await CheckAsync(late, productId, image.OptionValueId, adding: true, cancellationToken);
                if (late.Count > 0)
                {
                    return CatalogSupport.Invalid(late);
                }

                var others = await db.ProductImages.Where(i => i.ProductId == productId)
                    .Select(i => new { i.SortOrder, i.IsPrimary }).ToListAsync(cancellationToken);
                var added = new ProductImage
                {
                    ProductId = productId,
                    OptionValueId = image.OptionValueId,
                    StorageKey = key,
                    ContentType = "image/webp",
                    SizeBytes = picture.Content.Length,
                    Width = picture.Width,
                    Height = picture.Height,
                    IsPrimary = others.All(o => !o.IsPrimary),
                    SortOrder = others.Count == 0 ? 0 : others.Max(o => o.SortOrder) + 1,
                    CreatedAtUtc = time.GetUtcNow().UtcDateTime,
                };
                added.Translations.AddRange(alt.Select(text => new ProductImageTranslation
                {
                    LanguageCode = text.Key,
                    AltText = text.Value,
                }));
                db.ProductImages.Add(added);
                await db.SaveChangesAsync(cancellationToken);
                audit.Add("product.image_added", Target, productId, new { imageId = added.Id });
                await db.SaveChangesAsync(cancellationToken);
                return ProductStore.Image(added);
            }, cancellationToken);
            kept = result.Failure is null;
            return result;
        }
        finally
        {
            // A picture nothing refers to is not left behind.
            if (!kept)
            {
                storage.Delete(key);
            }
        }
    }

    public Task<Result<AdminImage>> UpdateAsync(
        int productId, int imageId, ImageUpdate input, CancellationToken cancellationToken) =>
        db.InTransactionAsync<AdminImage>(async () =>
        {
            if (await db.LockProductAsync(productId, cancellationToken) is null
                || await db.ProductImages.Include(i => i.Translations).SingleOrDefaultAsync(
                    i => i.Id == imageId && i.ProductId == productId, cancellationToken) is not { } image)
            {
                return AppError.NotFound;
            }

            var problems = new List<FieldProblem>();
            var alt = CatalogSupport.Texts(problems, "alt", input.Alt, ImageLimits.AltLength);
            await CheckAsync(problems, productId, input.OptionValueId, adding: false, cancellationToken);
            // The primary picture changes by naming another one.
            if (image.IsPrimary && !input.IsPrimary!.Value)
            {
                problems.Add(new FieldProblem("isPrimary", "not_allowed"));
            }

            if (problems.Count > 0)
            {
                return CatalogSupport.Invalid(problems);
            }

            if (!image.IsPrimary && input.IsPrimary!.Value)
            {
                var current = await db.ProductImages
                    .Where(i => i.ProductId == productId && i.IsPrimary).ToListAsync(cancellationToken);
                current.ForEach(i => i.IsPrimary = false);
                // Saved first: the database allows one primary picture at any moment.
                await db.SaveChangesAsync(cancellationToken);
                image.IsPrimary = true;
            }

            image.OptionValueId = input.OptionValueId;
            image.SortOrder = input.SortOrder!.Value;
            foreach (var translation in image.Translations.ToList())
            {
                if (alt.TryGetValue(translation.LanguageCode, out var text))
                {
                    translation.AltText = text;
                }
                else
                {
                    image.Translations.Remove(translation);
                    db.ProductImageTranslations.Remove(translation);
                }
            }

            image.Translations.AddRange(alt
                .Where(text => image.Translations.All(t => t.LanguageCode != text.Key))
                .Select(text => new ProductImageTranslation { ImageId = image.Id, LanguageCode = text.Key, AltText = text.Value }));
            audit.Add("product.image_updated", Target, productId, new { imageId });
            await db.SaveChangesAsync(cancellationToken);
            return ProductStore.Image(image);
        }, cancellationToken);

    public async Task<Result<Done>> DeleteAsync(int productId, int imageId, CancellationToken cancellationToken)
    {
        string? key = null;
        var result = await db.InTransactionAsync<Done>(async () =>
        {
            if (await db.LockProductAsync(productId, cancellationToken) is not { } product)
            {
                return AppError.NotFound;
            }

            var images = await db.ProductImages.Where(i => i.ProductId == productId)
                .OrderBy(i => i.SortOrder).ThenBy(i => i.Id).ToListAsync(cancellationToken);
            if (images.SingleOrDefault(i => i.Id == imageId) is not { } image)
            {
                return AppError.NotFound;
            }

            if (product.Status == ProductStatus.Published && images.Count == 1)
            {
                return AppError.PublishRequirementsNotMet;
            }

            db.ProductImages.Remove(image);
            await db.SaveChangesAsync(cancellationToken);
            if (image.IsPrimary && images.FirstOrDefault(i => i.Id != imageId) is { } next)
            {
                next.IsPrimary = true;
            }

            audit.Add("product.image_removed", Target, productId, new { imageId });
            await db.SaveChangesAsync(cancellationToken);
            key = image.StorageKey;
            return default(Done);
        }, cancellationToken);

        // Only once the row is gone for good.
        if (result.Failure is null && key is not null)
        {
            storage.Delete(key);
        }

        return result;
    }

    private async Task CheckAsync(
        List<FieldProblem> problems, int productId, int? optionValueId, bool adding, CancellationToken cancellationToken)
    {
        if (adding && await db.ProductImages.CountAsync(i => i.ProductId == productId, cancellationToken)
            >= ImageLimits.MaxPerProduct)
        {
            problems.Add(new FieldProblem("file", "too_many_images"));
        }

        if (optionValueId is { } valueId && !await db.ProductOptionValues.AnyAsync(
            v => v.Id == valueId && v.ProductId == productId, cancellationToken))
        {
            problems.Add(new FieldProblem("optionValueId", "not_allowed"));
        }
    }
}
