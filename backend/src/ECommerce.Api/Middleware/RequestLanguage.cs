using ECommerce.Domain.Common;
using Microsoft.Net.Http.Headers;

namespace ECommerce.Api.Middleware;

/// <summary>The language for catalog text: the best supported one in <c>Accept-Language</c>, otherwise English.</summary>
public static class RequestLanguage
{
    public static string Of(HttpRequest request) =>
        request.GetTypedHeaders().AcceptLanguage
            .Where(accepted => accepted.Quality is null or > 0)
            .OrderByDescending(accepted => accepted.Quality ?? 1)
            .Select(Supported)
            .FirstOrDefault(language => language is not null)
        ?? LanguageCodes.English;

    private static string? Supported(StringWithQualityHeaderValue accepted)
    {
        var tag = accepted.Value.Value ?? "";
        var primary = tag.Split('-')[0].ToLowerInvariant();
        return primary is LanguageCodes.English or LanguageCodes.Arabic or LanguageCodes.Hebrew ? primary : null;
    }
}
