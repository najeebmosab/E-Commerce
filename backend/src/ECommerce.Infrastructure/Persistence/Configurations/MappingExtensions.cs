using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ECommerce.Infrastructure.Persistence.Configurations;

internal static class MappingExtensions
{
    public const string CaseInsensitive = "Latin1_General_100_CI_AS";
    public const string UtcNow = "SYSUTCDATETIME()";

    public static PropertyBuilder<string> LanguageCode(this PropertyBuilder<string> property) =>
        property.HasColumnType("char(2)");

    public static PropertyBuilder<T> Ascii<T>(this PropertyBuilder<T> property, int length) =>
        property.HasMaxLength(length).IsUnicode(false);

    /// <summary>An enum stored as a short ASCII string, guarded by a CHECK constraint.</summary>
    public static PropertyBuilder<TEnum> EnumText<TEnum>(this PropertyBuilder<TEnum> property, int length) =>
        property.HasConversion<string>().HasMaxLength(length).IsUnicode(false);

    public static PropertyBuilder<DateTime> DefaultUtcNow(this PropertyBuilder<DateTime> property, string table, string column) =>
        property.HasDefaultValueSql(UtcNow, $"DF_{table}_{column}");

    /// <summary>
    /// A database default. The sentinel equals the default, so every other value, including false and 0, is sent as is.
    /// </summary>
    public static PropertyBuilder<T> DefaultsTo<T>(this PropertyBuilder<T> property, T value, string constraintName)
    {
        property.HasDefaultValue(value, constraintName);
        property.Metadata.Sentinel = value;
        return property;
    }

    public static void Check<T>(this EntityTypeBuilder<T> entity, string name, string sql) where T : class =>
        entity.ToTable(table => table.HasCheckConstraint(name, sql));
}
