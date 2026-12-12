using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using SkiaSharp;

namespace ECommerce.Infrastructure.Catalog.Media;

public sealed record ProcessedImage(byte[] Content, int Width, int Height);

/// <summary>
/// Turns an untrusted upload into a WebP image of our own making (SECURITY_ARCHITECTURE "File uploads").
/// Only the pixels survive: metadata and anything appended to the file are left behind.
/// </summary>
public sealed class ImageProcessor : IDisposable
{
    private const int Quality = 82;

    // Decoding takes up to four bytes per pixel, so one image at a time keeps the memory bounded.
    private readonly SemaphoreSlim _oneAtATime = new(1, 1);

    public async Task<Result<ProcessedImage>> ProcessAsync(UploadedFile file, CancellationToken cancellationToken)
    {
        if (file.Content.Length > ImageLimits.MaxFileBytes)
        {
            return AppError.FileTooLarge;
        }

        if (DeclaredFormat(file) is not { } format || SignatureFormat(file.Content) != format)
        {
            return AppError.UnsupportedMediaType;
        }

        await _oneAtATime.WaitAsync(cancellationToken);
        try
        {
            return Process(file.Content, format);
        }
        finally
        {
            _oneAtATime.Release();
        }
    }

    public void Dispose() => _oneAtATime.Dispose();

    /// <summary>The format the file claims, provided its name and its declared type agree.</summary>
    private static SKEncodedImageFormat? DeclaredFormat(UploadedFile file)
    {
        SKEncodedImageFormat? byName = Path.GetExtension(file.FileName).ToUpperInvariant() switch
        {
            ".JPG" or ".JPEG" => SKEncodedImageFormat.Jpeg,
            ".PNG" => SKEncodedImageFormat.Png,
            ".WEBP" => SKEncodedImageFormat.Webp,
            _ => null,
        };
        SKEncodedImageFormat? byType = file.ContentType.ToUpperInvariant() switch
        {
            "IMAGE/JPEG" => SKEncodedImageFormat.Jpeg,
            "IMAGE/PNG" => SKEncodedImageFormat.Png,
            "IMAGE/WEBP" => SKEncodedImageFormat.Webp,
            _ => null,
        };
        return byName == byType ? byName : null;
    }

    private static SKEncodedImageFormat? SignatureFormat(ReadOnlySpan<byte> content)
    {
        if (content.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]))
        {
            return SKEncodedImageFormat.Jpeg;
        }

        if (content.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))
        {
            return SKEncodedImageFormat.Png;
        }

        return content.Length >= 12 && content.StartsWith("RIFF"u8) && content[8..].StartsWith("WEBP"u8)
            ? SKEncodedImageFormat.Webp
            : null;
    }

    private static Result<ProcessedImage> Process(byte[] content, SKEncodedImageFormat format)
    {
        using var data = SKData.CreateCopy(content);
        using var codec = SKCodec.Create(data);
        if (codec is null || codec.EncodedFormat != format)
        {
            return AppError.InvalidImage;
        }

        // The dimensions come from the header: a small file that unpacks into a huge picture stops here.
        var (width, height) = (codec.Info.Width, codec.Info.Height);
        if (width <= 0 || height <= 0 || (long)width * height > ImageLimits.MaxPixels)
        {
            return AppError.InvalidImage;
        }

        using var srgb = SKColorSpace.CreateSrgb();
        var info = new SKImageInfo(width, height, SKColorType.Rgba8888, SKAlphaType.Premul, srgb);
        using var decoded = new SKBitmap();
        // Anything short of a complete picture, such as a truncated file, is refused.
        if (!decoded.TryAllocPixels(info) || codec.GetPixels(info, decoded.GetPixels()) != SKCodecResult.Success)
        {
            return AppError.InvalidImage;
        }

        return Render(decoded, codec.EncodedOrigin, srgb);
    }

    /// <summary>Scales down, turns the picture the way the camera meant it and encodes it.</summary>
    private static Result<ProcessedImage> Render(SKBitmap decoded, SKEncodedOrigin origin, SKColorSpace srgb)
    {
        var scale = Math.Min(1f, (float)ImageLimits.StoredLongestSide / Math.Max(decoded.Width, decoded.Height));
        var width = Math.Max(1, (int)MathF.Round(decoded.Width * scale));
        var height = Math.Max(1, (int)MathF.Round(decoded.Height * scale));
        var turned = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
        var target = new SKImageInfo(
            turned ? height : width, turned ? width : height, SKColorType.Rgba8888, SKAlphaType.Premul, srgb);

        using var surface = SKSurface.Create(target);
        if (surface is null)
        {
            return AppError.InvalidImage;
        }

        var canvas = surface.Canvas;
        canvas.Clear(SKColors.Transparent);
        Orient(canvas, origin, width, height);
        using var source = SKImage.FromBitmap(decoded);
        canvas.DrawImage(source, new SKRect(0, 0, width, height), new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
        canvas.Flush();

        using var result = surface.Snapshot();
        using var encoded = result.Encode(SKEncodedImageFormat.Webp, Quality);
        return encoded is null
            ? AppError.InvalidImage
            : new ProcessedImage(encoded.ToArray(), target.Width, target.Height);
    }

    // The eight orientations a camera can record (EXIF), for a picture drawn w wide and h high.
    private static void Orient(SKCanvas canvas, SKEncodedOrigin origin, int w, int h)
    {
        var matrix = origin switch
        {
            SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, w, 0, 1, 0, 0, 0, 1),
            SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, w, 0, -1, h, 0, 0, 1),
            SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, h, 0, 0, 1),
            SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
            SKEncodedOrigin.RightTop => new SKMatrix(0, -1, h, 1, 0, 0, 0, 0, 1),
            SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, h, -1, 0, w, 0, 0, 1),
            SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, w, 0, 0, 1),
            _ => SKMatrix.Identity,
        };
        canvas.SetMatrix(matrix);
    }
}
