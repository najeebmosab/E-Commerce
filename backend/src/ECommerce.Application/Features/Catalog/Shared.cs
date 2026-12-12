namespace ECommerce.Application.Features.Catalog;

/// <summary>A text in the three languages. English is the one that must exist (BR-L10N-01).</summary>
public sealed class LocalizedText
{
    public string? En { get; init; }
    public string? Ar { get; init; }
    public string? He { get; init; }
}

/// <summary>Where an uploaded picture is served from.</summary>
public static class MediaUrl
{
    public const string Prefix = "/api/v1/media/";

    public static string For(string storageKey) => Prefix + storageKey;
}
