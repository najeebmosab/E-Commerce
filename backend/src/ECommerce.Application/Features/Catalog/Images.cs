using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;

namespace ECommerce.Application.Features.Catalog;

/// <summary>What an upload may be. The same limits are shown to the administrator.</summary>
public static class ImageLimits
{
    public const int MaxFileBytes = 5 * 1024 * 1024;
    public const int MaxPixels = 25_000_000;
    public const int MaxPerProduct = 8;
    public const int StoredLongestSide = 1600;
    /// <summary>The smaller widths a stored picture is also served in (<c>?w=</c>), and no others.</summary>
    public static readonly IReadOnlyList<int> ServedWidths = [320, 480, 800];
    public const int AltLength = 200;
}

/// <summary>An uploaded file as it arrived. Nothing about it is trusted.</summary>
public sealed record UploadedFile(string FileName, string ContentType, byte[] Content);

public sealed record NewImage(UploadedFile File, LocalizedText Alt, int? OptionValueId);

public sealed class ImageUpdate
{
    [Required(ErrorMessage = "required")]
    public LocalizedText? Alt { get; init; }

    public int? OptionValueId { get; init; }

    [Required(ErrorMessage = "required")]
    public bool? IsPrimary { get; init; }

    [Required(ErrorMessage = "required"), Range(0, 100000, ErrorMessage = "out_of_range")]
    public int? SortOrder { get; init; }
}

public interface IImageService
{
    Task<Result<AdminImage>> UploadAsync(int productId, NewImage image, CancellationToken cancellationToken);
    Task<Result<AdminImage>> UpdateAsync(int productId, int imageId, ImageUpdate input, CancellationToken cancellationToken);
    Task<Result<Done>> DeleteAsync(int productId, int imageId, CancellationToken cancellationToken);
}

/// <summary>Where processed images are kept.</summary>
public interface IMediaStorage
{
    /// <summary>Stores a processed image under a new name of the server's own making and returns it.</summary>
    Task<string> SaveAsync(byte[] webp, CancellationToken cancellationToken);

    /// <summary>
    /// Null if the name is not one of ours or there is no such file. With a width, one of
    /// <see cref="ImageLimits.ServedWidths"/>, a copy of that width; a narrower picture is given as it is.
    /// </summary>
    Task<Stream?> OpenAsync(string key, int? width, CancellationToken cancellationToken);

    void Delete(string key);
}
