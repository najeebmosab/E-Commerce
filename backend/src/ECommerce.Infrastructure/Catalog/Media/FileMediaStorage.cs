using System.Text.RegularExpressions;
using ECommerce.Application.Features.Catalog;
using SkiaSharp;

namespace ECommerce.Infrastructure.Catalog.Media;

/// <summary>
/// Images in one folder, outside anything the web server serves by itself. Narrower copies are made when they are
/// first asked for and kept under <c>sizes</c>; they can be deleted at any time and are not worth backing up.
/// </summary>
public sealed partial class FileMediaStorage(string folder) : IMediaStorage, IDisposable
{
    private const int Quality = 82;

    private readonly string _folder = Path.GetFullPath(folder);

    // One picture is scaled at a time, which keeps the memory bounded.
    private readonly SemaphoreSlim _oneAtATime = new(1, 1);

    // The only names that are ever read or deleted. No separators and no dots but the extension's,
    // so a name cannot leave the folder.
    [GeneratedRegex(@"\A[0-9a-f]{32}\.webp\z", RegexOptions.CultureInvariant)]
    private static partial Regex KeyFormat();

    public async Task<string> SaveAsync(byte[] webp, CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(_folder);
        var key = $"{Guid.NewGuid():N}.webp";
        await using var file = new FileStream(Path.Combine(_folder, key), FileMode.CreateNew, FileAccess.Write);
        await file.WriteAsync(webp, cancellationToken);
        return key;
    }

    public async Task<Stream?> OpenAsync(string key, int? width, CancellationToken cancellationToken)
    {
        if (!KeyFormat().IsMatch(key))
        {
            return null;
        }

        var original = Path.Combine(_folder, key);
        if (!File.Exists(original))
        {
            return null;
        }

        if (width is not { } wanted || !ImageLimits.ServedWidths.Contains(wanted))
        {
            return Read(original);
        }

        var copy = CopyPath(key, wanted);
        if (File.Exists(copy))
        {
            return Read(copy);
        }

        await _oneAtATime.WaitAsync(cancellationToken);
        try
        {
            if (!File.Exists(copy) && Scale(original, wanted) is { } scaled)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
                // Written under another name first: a reader never meets half a picture.
                await File.WriteAllBytesAsync(copy + ".part", scaled, cancellationToken);
                File.Move(copy + ".part", copy, overwrite: true);
            }
        }
        finally
        {
            _oneAtATime.Release();
        }

        return Read(File.Exists(copy) ? copy : original);
    }

    public void Delete(string key)
    {
        if (!KeyFormat().IsMatch(key))
        {
            return;
        }

        File.Delete(Path.Combine(_folder, key));
        foreach (var width in ImageLimits.ServedWidths)
        {
            var copy = CopyPath(key, width);
            if (File.Exists(copy))
            {
                File.Delete(copy);
            }
        }
    }

    public void Dispose() => _oneAtATime.Dispose();

    private string CopyPath(string key, int width) =>
        Path.Combine(_folder, "sizes", $"{Path.GetFileNameWithoutExtension(key)}-{width}.webp");

    private static FileStream Read(string path) =>
        new(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete);

    /// <summary>Null when the picture is not wider than asked: it is never enlarged.</summary>
    private static byte[]? Scale(string path, int width)
    {
        using var source = SKBitmap.Decode(path);
        if (source is null || source.Width <= width)
        {
            return null;
        }

        var height = Math.Max(1, (int)MathF.Round(source.Height * (float)width / source.Width));
        using var scaled = source.Resize(
            new SKImageInfo(width, height, source.ColorType, source.AlphaType, source.ColorSpace),
            new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
        using var encoded = scaled?.Encode(SKEncodedImageFormat.Webp, Quality);
        return encoded?.ToArray();
    }
}
