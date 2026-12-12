using System.Globalization;
using System.Text;

namespace ECommerce.Domain.Catalog;

/// <summary>The readable part of an address, made once from the English name and then kept.</summary>
public static class Slug
{
    /// <summary>Lower-case ASCII letters and digits joined by single hyphens.</summary>
    public static string From(string name, int maxLength, string whenEmpty)
    {
        var slug = new StringBuilder(maxLength);
        // Decomposing splits "é" into "e" and an accent, and the accent is then dropped.
        foreach (var character in name.Normalize(NormalizationForm.FormD))
        {
            if (char.IsAsciiLetterOrDigit(character))
            {
                slug.Append(char.ToLowerInvariant(character));
            }
            else if (CharUnicodeInfo.GetUnicodeCategory(character) != UnicodeCategory.NonSpacingMark
                && slug.Length > 0 && slug[^1] != '-')
            {
                slug.Append('-');
            }

            if (slug.Length >= maxLength)
            {
                break;
            }
        }

        var result = slug.ToString().Trim('-');
        return result.Length == 0 ? whenEmpty : result;
    }

    /// <summary>The first of "name", "name-2", "name-3" ... that is not taken.</summary>
    public static string Unused(string slug, IReadOnlyCollection<string> taken)
    {
        var used = new HashSet<string>(taken, StringComparer.OrdinalIgnoreCase);
        var candidate = slug;
        for (var number = 2; used.Contains(candidate); number++)
        {
            candidate = $"{slug}-{number.ToString(CultureInfo.InvariantCulture)}";
        }

        return candidate;
    }
}
