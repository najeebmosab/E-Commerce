namespace ECommerce.Domain.Common;

public enum ActorType { Admin, Customer, System, Anonymous }

/// <summary>The three supported languages, as stored in the database.</summary>
public static class LanguageCodes
{
    public const string English = "en";
    public const string Arabic = "ar";
    public const string Hebrew = "he";
}
