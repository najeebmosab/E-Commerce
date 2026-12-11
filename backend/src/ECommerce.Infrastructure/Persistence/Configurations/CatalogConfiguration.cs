using ECommerce.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ECommerce.Infrastructure.Persistence.Configurations;

internal sealed class CategoryConfiguration : IEntityTypeConfiguration<Category>
{
    public void Configure(EntityTypeBuilder<Category> category)
    {
        category.ToTable("Categories");
        // Always 1 for a child. FK_Categories_Parent over (ParentId, ParentLevel) is added by the migration
        // with SQL, because EF cannot put a foreign key on a computed column.
        category.Property<byte?>("ParentLevel")
            .HasComputedColumnSql("CAST(CASE WHEN ParentId IS NULL THEN NULL ELSE 1 END AS tinyint)", stored: true);
        category.Property(x => x.Slug).Ascii(120);
        category.Property(x => x.SortOrder).DefaultsTo(0, "DF_Categories_SortOrder");
        category.Property(x => x.CreatedAtUtc).DefaultUtcNow("Categories", "CreatedAtUtc");
        category.Property(x => x.RowVersion).IsRowVersion();
        category.HasIndex(x => new { x.Id, x.Level }).IsUnique().HasDatabaseName("UQ_Categories_Id_Level");
        category.HasIndex(x => x.Slug).IsUnique().HasDatabaseName("UQ_Categories_Slug");
        category.HasIndex(x => x.ParentId).HasDatabaseName("IX_Categories_ParentId");
        category.Check("CK_Categories_Level", "([Level] = 1 AND ParentId IS NULL) OR ([Level] = 2 AND ParentId IS NOT NULL)");
    }
}

internal sealed class CategoryTranslationConfiguration : IEntityTypeConfiguration<CategoryTranslation>
{
    public void Configure(EntityTypeBuilder<CategoryTranslation> t)
    {
        t.ToTable("CategoryTranslations");
        t.HasKey(x => new { x.CategoryId, x.LanguageCode });
        t.Property(x => x.LanguageCode).LanguageCode();
        t.Property(x => x.Name).HasMaxLength(100);
        t.HasOne<Category>().WithMany(x => x.Translations).HasForeignKey(x => x.CategoryId)
            .HasConstraintName("FK_CategoryTranslations_Categories_CategoryId");
        t.Check("CK_CategoryTranslations_Language", "LanguageCode IN ('en', 'ar', 'he')");
        t.Check("CK_CategoryTranslations_Name", "LEN(Name) > 0");
    }
}

internal sealed class BrandConfiguration : IEntityTypeConfiguration<Brand>
{
    public void Configure(EntityTypeBuilder<Brand> brand)
    {
        brand.ToTable("Brands");
        brand.Property(x => x.Name).HasMaxLength(100);
        brand.Property(x => x.CreatedAtUtc).DefaultUtcNow("Brands", "CreatedAtUtc");
        brand.Property(x => x.RowVersion).IsRowVersion();
        brand.HasIndex(x => x.Name).IsUnique().HasDatabaseName("UQ_Brands_Name");
        brand.Check("CK_Brands_Name", "LEN(Name) > 0");
    }
}

internal sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> product)
    {
        product.ToTable("Products");
        product.Property(x => x.Slug).Ascii(160);
        product.Property(x => x.Status).EnumText(12).DefaultsTo(ProductStatus.Draft, "DF_Products_Status");
        product.Property(x => x.CreatedAtUtc).DefaultUtcNow("Products", "CreatedAtUtc");
        product.Property(x => x.UpdatedAtUtc).DefaultUtcNow("Products", "UpdatedAtUtc");
        product.Property(x => x.RowVersion).IsRowVersion();
        product.HasOne<Category>().WithMany().HasForeignKey(x => x.CategoryId).HasConstraintName("FK_Products_Categories_CategoryId");
        product.HasOne<Brand>().WithMany().HasForeignKey(x => x.BrandId).HasConstraintName("FK_Products_Brands_BrandId");
        product.HasIndex(x => x.Slug).IsUnique().HasDatabaseName("UQ_Products_Slug");
        product.HasIndex(x => new { x.Status, x.PublishedAtUtc }).IsDescending(false, true)
            .IncludeProperties(x => new { x.CategoryId, x.BrandId, x.Slug }).HasDatabaseName("IX_Products_Status_PublishedAt");
        product.HasIndex(x => x.CategoryId).HasDatabaseName("IX_Products_CategoryId");
        product.HasIndex(x => x.BrandId).HasDatabaseName("IX_Products_BrandId");
        product.Check("CK_Products_Status", "Status IN ('Draft', 'Published', 'Archived')");
        product.Check("CK_Products_PublishedAt", "Status <> 'Published' OR PublishedAtUtc IS NOT NULL");
    }
}

internal sealed class ProductTranslationConfiguration : IEntityTypeConfiguration<ProductTranslation>
{
    public void Configure(EntityTypeBuilder<ProductTranslation> t)
    {
        t.ToTable("ProductTranslations");
        t.HasKey(x => new { x.ProductId, x.LanguageCode });
        t.Property(x => x.LanguageCode).LanguageCode();
        t.Property(x => x.Name).HasMaxLength(150);
        t.Property(x => x.Description).HasMaxLength(4000);
        t.HasOne<Product>().WithMany(x => x.Translations).HasForeignKey(x => x.ProductId)
            .HasConstraintName("FK_ProductTranslations_Products_ProductId");
        t.HasIndex(x => new { x.LanguageCode, x.Name }).HasDatabaseName("IX_ProductTranslations_Language_Name");
        t.Check("CK_ProductTranslations_Language", "LanguageCode IN ('en', 'ar', 'he')");
        t.Check("CK_ProductTranslations_Name", "LEN(Name) > 0");
    }
}

/// <summary>At most two options per product (DEC-016).</summary>
internal sealed class ProductOptionConfiguration : IEntityTypeConfiguration<ProductOption>
{
    public void Configure(EntityTypeBuilder<ProductOption> option)
    {
        option.ToTable("ProductOptions");
        option.HasAlternateKey(x => new { x.ProductId, x.Id }).HasName("UQ_ProductOptions_Product_Id");
        option.HasIndex(x => new { x.ProductId, x.Position }).IsUnique().HasDatabaseName("UQ_ProductOptions_Product_Position");
        option.HasOne<Product>().WithMany(x => x.Options).HasForeignKey(x => x.ProductId)
            .HasConstraintName("FK_ProductOptions_Products_ProductId");
        option.Check("CK_ProductOptions_Position", "Position IN (1, 2)");
    }
}

internal sealed class ProductOptionTranslationConfiguration : IEntityTypeConfiguration<ProductOptionTranslation>
{
    public void Configure(EntityTypeBuilder<ProductOptionTranslation> t)
    {
        t.ToTable("ProductOptionTranslations");
        t.HasKey(x => new { x.OptionId, x.LanguageCode });
        t.Property(x => x.LanguageCode).LanguageCode();
        t.Property(x => x.Name).HasMaxLength(50);
        t.HasOne<ProductOption>().WithMany(x => x.Translations).HasForeignKey(x => x.OptionId)
            .HasConstraintName("FK_ProductOptionTranslations_ProductOptions_OptionId");
        t.Check("CK_ProductOptionTranslations_Language", "LanguageCode IN ('en', 'ar', 'he')");
    }
}

internal sealed class ProductOptionValueConfiguration : IEntityTypeConfiguration<ProductOptionValue>
{
    public void Configure(EntityTypeBuilder<ProductOptionValue> value)
    {
        value.ToTable("ProductOptionValues");
        value.HasAlternateKey(x => new { x.ProductId, x.Id }).HasName("UQ_ProductOptionValues_Product_Id");
        value.Property(x => x.SortOrder).DefaultsTo(0, "DF_ProductOptionValues_SortOrder");
        value.Property(x => x.SwatchHex).HasColumnType("char(7)");
        value.HasOne<ProductOption>().WithMany().HasForeignKey(x => new { x.ProductId, x.OptionId })
            .HasPrincipalKey(x => new { x.ProductId, x.Id }).HasConstraintName("FK_ProductOptionValues_ProductOptions");
        value.HasIndex(x => x.OptionId).HasDatabaseName("IX_ProductOptionValues_OptionId");
        value.Check("CK_ProductOptionValues_SwatchHex",
            "SwatchHex IS NULL OR SwatchHex LIKE '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'");
    }
}

internal sealed class ProductOptionValueTranslationConfiguration : IEntityTypeConfiguration<ProductOptionValueTranslation>
{
    public void Configure(EntityTypeBuilder<ProductOptionValueTranslation> t)
    {
        t.ToTable("ProductOptionValueTranslations");
        t.HasKey(x => new { x.OptionValueId, x.LanguageCode });
        t.Property(x => x.LanguageCode).LanguageCode();
        t.Property(x => x.Name).HasMaxLength(50);
        t.HasOne<ProductOptionValue>().WithMany(x => x.Translations).HasForeignKey(x => x.OptionValueId)
            .HasConstraintName("FK_ProductOptionValueTranslations_Values");
        t.Check("CK_ProductOptionValueTranslations_Language", "LanguageCode IN ('en', 'ar', 'he')");
    }
}

internal sealed class ProductVariantConfiguration : IEntityTypeConfiguration<ProductVariant>
{
    public void Configure(EntityTypeBuilder<ProductVariant> variant)
    {
        variant.ToTable("ProductVariants");
        variant.Property(x => x.Sku).HasMaxLength(64).UseCollation(MappingExtensions.CaseInsensitive);
        variant.Property(x => x.IsActive).DefaultsTo(true, "DF_ProductVariants_IsActive");
        variant.Property(x => x.CreatedAtUtc).DefaultUtcNow("ProductVariants", "CreatedAtUtc");
        variant.Property(x => x.RowVersion).IsRowVersion();
        variant.HasIndex(x => x.Sku).IsUnique().HasDatabaseName("UQ_ProductVariants_Sku");
        // No filter: SQL Server treats NULLs as equal, so a product has at most one variant without options.
        variant.HasIndex(x => new { x.ProductId, x.Option1ValueId, x.Option2ValueId }).IsUnique().HasFilter(null)
            .HasDatabaseName("UQ_ProductVariants_Combination");
        variant.HasOne<Product>().WithMany(x => x.Variants).HasForeignKey(x => x.ProductId)
            .HasConstraintName("FK_ProductVariants_Products_ProductId");
        variant.HasOne<ProductOptionValue>().WithMany().HasForeignKey(x => new { x.ProductId, x.Option1ValueId })
            .HasPrincipalKey(x => new { x.ProductId, x.Id }).IsRequired(false).HasConstraintName("FK_ProductVariants_Option1Value");
        variant.HasOne<ProductOptionValue>().WithMany().HasForeignKey(x => new { x.ProductId, x.Option2ValueId })
            .HasPrincipalKey(x => new { x.ProductId, x.Id }).IsRequired(false).HasConstraintName("FK_ProductVariants_Option2Value");
        variant.Check("CK_ProductVariants_Price", "Price > 0");
        variant.Check("CK_ProductVariants_Options", "Option2ValueId IS NULL OR Option1ValueId IS NOT NULL");
        variant.Check("CK_ProductVariants_Sku", "LEN(Sku) > 0");
    }
}

internal sealed class ProductImageConfiguration : IEntityTypeConfiguration<ProductImage>
{
    public void Configure(EntityTypeBuilder<ProductImage> image)
    {
        image.ToTable("ProductImages");
        image.Property(x => x.StorageKey).Ascii(100);
        image.Property(x => x.ContentType).Ascii(32);
        image.Property(x => x.IsPrimary).DefaultsTo(false, "DF_ProductImages_IsPrimary");
        image.Property(x => x.SortOrder).DefaultsTo(0, "DF_ProductImages_SortOrder");
        image.Property(x => x.CreatedAtUtc).DefaultUtcNow("ProductImages", "CreatedAtUtc");
        image.HasIndex(x => x.StorageKey).IsUnique().HasDatabaseName("UQ_ProductImages_StorageKey");
        image.HasOne<Product>().WithMany(x => x.Images).HasForeignKey(x => x.ProductId)
            .HasConstraintName("FK_ProductImages_Products_ProductId");
        image.HasOne<ProductOptionValue>().WithMany().HasForeignKey(x => new { x.ProductId, x.OptionValueId })
            .HasPrincipalKey(x => new { x.ProductId, x.Id }).IsRequired(false).HasConstraintName("FK_ProductImages_OptionValue");
        image.HasIndex(x => new { x.ProductId, x.SortOrder }).HasDatabaseName("IX_ProductImages_ProductId_SortOrder");
        image.HasIndex(x => x.ProductId, "UX_ProductImages_OnePrimary").IsUnique().HasFilter("IsPrimary = 1");
        image.Check("CK_ProductImages_ContentType", "ContentType IN ('image/webp')");
        image.Check("CK_ProductImages_Size", "SizeBytes > 0 AND Width > 0 AND Height > 0");
    }
}

internal sealed class ProductImageTranslationConfiguration : IEntityTypeConfiguration<ProductImageTranslation>
{
    public void Configure(EntityTypeBuilder<ProductImageTranslation> t)
    {
        t.ToTable("ProductImageTranslations");
        t.HasKey(x => new { x.ImageId, x.LanguageCode });
        t.Property(x => x.LanguageCode).LanguageCode();
        t.Property(x => x.AltText).HasMaxLength(200);
        t.HasOne<ProductImage>().WithMany(x => x.Translations).HasForeignKey(x => x.ImageId)
            .HasConstraintName("FK_ProductImageTranslations_ProductImages_ImageId");
        t.Check("CK_ProductImageTranslations_Language", "LanguageCode IN ('en', 'ar', 'he')");
    }
}
