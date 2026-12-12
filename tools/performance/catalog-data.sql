-- The fixed dataset for speed measurement: 500 products, 1,500 variants (QUALITY_GATES.md).
-- Every value follows from the row number, so two runs give the same data. It adds rows to an empty,
-- migrated, throwaway database and refuses any other.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() NOT LIKE N'ECommerce[_]Test[_]%' THROW 50000, 'Only for a throwaway test database.', 1;
IF EXISTS (SELECT 1 FROM Products) THROW 50001, 'The database already has products.', 1;

BEGIN TRANSACTION;

DECLARE @now datetime2 = '2026-01-01';

INSERT Categories (Level, Slug, SortOrder, CreatedAtUtc)
SELECT 1, CONCAT('main-', value), value, @now FROM GENERATE_SERIES(1, 5);
INSERT Categories (ParentId, Level, Slug, SortOrder, CreatedAtUtc)
SELECT c.Id, 2, CONCAT('sub-', c.SortOrder, '-', s.value), s.value, @now
FROM Categories c CROSS JOIN GENERATE_SERIES(1, 4) s WHERE c.Level = 1;
INSERT CategoryTranslations (CategoryId, LanguageCode, Name)
SELECT Id, l.code, CONCAT(l.word, ' ', Slug) FROM Categories
CROSS JOIN (VALUES ('en', N'Category'), ('ar', N'فئة'), ('he', N'קטגוריה')) l(code, word);

INSERT Brands (Name, CreatedAtUtc) SELECT CONCAT('Brand ', value), @now FROM GENERATE_SERIES(1, 20);

INSERT Products (CategoryId, BrandId, Slug, Status, CreatedAtUtc, UpdatedAtUtc, PublishedAtUtc)
SELECT c.Id, b.Id, CONCAT('product-', n.value), 'Published',
    DATEADD(minute, n.value, @now), DATEADD(minute, n.value, @now), DATEADD(minute, n.value, @now)
FROM GENERATE_SERIES(1, 500) n
JOIN (SELECT Id, ROW_NUMBER() OVER (ORDER BY Id) - 1 AS r FROM Categories WHERE Level = 2) c ON c.r = n.value % 20
JOIN (SELECT Id, ROW_NUMBER() OVER (ORDER BY Id) - 1 AS r FROM Brands) b ON b.r = (n.value * 7) % 20;

INSERT ProductTranslations (ProductId, LanguageCode, Name, Description)
SELECT p.Id, l.code, CONCAT(l.word, ' ', p.Id), REPLICATE(l.text, 4)
FROM Products p CROSS JOIN (VALUES
    ('en', N'Product', N'A considered object for an everyday room, made to be used. '),
    ('ar', N'منتج', N'قطعة مختارة بعناية لغرف كل يوم، صُنعت لتُستعمل. '),
    ('he', N'מוצר', N'חפץ שנבחר בקפידה לחדרים של יום־יום, ונעשה לשימוש. ')) l(code, word, text);

-- Three variants each, on one option.
INSERT ProductOptions (ProductId, Position) SELECT Id, 1 FROM Products;
INSERT ProductOptionValues (ProductId, OptionId, SortOrder)
SELECT o.ProductId, o.Id, s.value FROM ProductOptions o CROSS JOIN GENERATE_SERIES(0, 2) s;
INSERT ProductOptionTranslations (OptionId, LanguageCode, Name) SELECT Id, 'en', N'Size' FROM ProductOptions;
INSERT ProductOptionValueTranslations (OptionValueId, LanguageCode, Name)
SELECT Id, 'en', CONCAT(N'Size ', SortOrder + 1) FROM ProductOptionValues;
INSERT ProductVariants (ProductId, Sku, Option1ValueId, Price, IsActive, CreatedAtUtc)
SELECT ProductId, CONCAT('PERF-', ProductId, '-', SortOrder), Id, 20 + (ProductId * 13) % 480 + SortOrder * 10, 1, @now
FROM ProductOptionValues;
INSERT InventoryItems (VariantId, Quantity, UpdatedAtUtc) SELECT Id, Id % 9, @now FROM ProductVariants;

-- One picture each. The files are copies of the demo pictures under names made from the product number.
INSERT ProductImages (ProductId, StorageKey, ContentType, SizeBytes, Width, Height, IsPrimary, SortOrder, CreatedAtUtc)
SELECT Id, CONCAT(RIGHT(CONCAT(REPLICATE('0', 32), Id), 32), '.webp'), 'image/webp', 30000, 1600, 1600, 1, 0, @now
FROM Products;
INSERT ProductImageTranslations (ImageId, LanguageCode, AltText) SELECT Id, 'en', N'A product' FROM ProductImages;

COMMIT;
SELECT (SELECT COUNT(*) FROM Products) AS products, (SELECT COUNT(*) FROM ProductVariants) AS variants;
