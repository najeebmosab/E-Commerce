namespace ECommerce.Domain.Catalog;

/// <summary>Prices are in ILS, above zero, with at most two decimals (BR-PRC-01).</summary>
public static class PriceRules
{
    public const decimal Highest = 9_999_999.99m;

    public static bool IsValid(decimal price) => price is > 0 and <= Highest && decimal.Round(price, 2) == price;
}
