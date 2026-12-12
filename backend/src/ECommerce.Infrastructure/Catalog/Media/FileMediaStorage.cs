using System.Text.RegularExpressions;
using ECommerce.Application.Features.Catalog;

namespace ECommerce.Infrastructure.Catalog.Media;

/// <summary>Images in one folder, outside anything the web server serves by itself.</summary>
public sealed partial class FileMediaStorage(string folder) : IMediaStorage
{
    private readonly string _folder = Path.GetFullPath(folder);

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

    public Stream? Open(string key)
    {
        if (!KeyFormat().IsMatch(key))
        {
            return null;
        }

        var path = Path.Combine(_folder, key);
        return File.Exists(path)
            ? new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete)
            : null;
    }

    public void Delete(string key)
    {
        if (KeyFormat().IsMatch(key))
        {
            File.Delete(Path.Combine(_folder, key));
        }
    }
}
