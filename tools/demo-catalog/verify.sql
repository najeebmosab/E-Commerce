-- Read-only checks and figures for a catalog. Every "check" line must be 0.
--   sqlcmd -S . -E -C -d ECommerce_Dev -W -h -1 -i tools/demo-catalog/verify.sql
SET NOCOUNT ON;

SELECT CONCAT('count: users=', (SELECT COUNT(*) FROM AspNetUsers), ' categories=', (SELECT COUNT(*) FROM Categories),
  ' (main=', (SELECT COUNT(*) FROM Categories WHERE ParentId IS NULL), ') brands=', (SELECT COUNT(*) FROM Brands),
  ' products=', (SELECT COUNT(*) FROM Products), ' variants=', (SELECT COUNT(*) FROM ProductVariants),
  ' images=', (SELECT COUNT(*) FROM ProductImages));

SELECT CONCAT('check: duplicate SKU = ', COUNT(*)) FROM (SELECT Sku FROM ProductVariants GROUP BY Sku HAVING COUNT(*) > 1) d;
SELECT CONCAT('check: duplicate product name = ', COUNT(*)) FROM
  (SELECT Name FROM ProductTranslations WHERE LanguageCode = 'en' GROUP BY Name HAVING COUNT(*) > 1) d;
SELECT CONCAT('check: product not named and described in en, ar and he = ', COUNT(*)) FROM Products p WHERE 3 >
  (SELECT COUNT(*) FROM ProductTranslations t WHERE t.ProductId = p.Id AND LEN(t.Name) > 0 AND LEN(t.Description) > 0);
SELECT CONCAT('check: category, option or value missing a language = ',
  (SELECT COUNT(*) FROM Categories c WHERE 3 > (SELECT COUNT(*) FROM CategoryTranslations t WHERE t.CategoryId = c.Id))
  + (SELECT COUNT(*) FROM ProductOptions o WHERE 3 > (SELECT COUNT(*) FROM ProductOptionTranslations t WHERE t.OptionId = o.Id))
  + (SELECT COUNT(*) FROM ProductOptionValues v WHERE 3 > (SELECT COUNT(*) FROM ProductOptionValueTranslations t WHERE t.OptionValueId = v.Id)));
SELECT CONCAT('check: image missing alternative text in a language = ', COUNT(*)) FROM ProductImages i WHERE 3 >
  (SELECT COUNT(*) FROM ProductImageTranslations t WHERE t.ImageId = i.Id AND LEN(t.AltText) > 0);
SELECT CONCAT('check: published without picture or active variant = ', COUNT(*)) FROM Products p WHERE p.Status = 'Published'
  AND (NOT EXISTS (SELECT 1 FROM ProductImages i WHERE i.ProductId = p.Id)
    OR NOT EXISTS (SELECT 1 FROM ProductVariants v WHERE v.ProductId = p.Id AND v.IsActive = 1));
SELECT CONCAT('check: product with pictures but not exactly one primary = ', COUNT(*)) FROM
  (SELECT ProductId FROM ProductImages GROUP BY ProductId HAVING SUM(CAST(IsPrimary AS int)) <> 1) d;
SELECT CONCAT('check: variant without one value per option = ', COUNT(*)) FROM ProductVariants v CROSS APPLY
  (SELECT COUNT(*) n FROM ProductOptions o WHERE o.ProductId = v.ProductId) o
  WHERE o.n <> IIF(v.Option1ValueId IS NULL, 0, 1) + IIF(v.Option2ValueId IS NULL, 0, 1);
SELECT CONCAT('check: repeated combination = ', COUNT(*)) FROM
  (SELECT ProductId FROM ProductVariants GROUP BY ProductId, Option1ValueId, Option2ValueId HAVING COUNT(*) > 1) d;
SELECT CONCAT('check: product in a missing category = ', COUNT(*)) FROM Products p
  WHERE NOT EXISTS (SELECT 1 FROM Categories c WHERE c.Id = p.CategoryId);
SELECT CONCAT('check: variant without stock record, or stock not equal to its movements = ', COUNT(*))
  FROM ProductVariants v LEFT JOIN InventoryItems i ON i.VariantId = v.Id
  WHERE i.VariantId IS NULL OR i.Quantity < 0
    OR i.Quantity <> ISNULL((SELECT SUM(m.QuantityChange) FROM StockMovements m WHERE m.VariantId = v.Id), 0);
SELECT CONCAT('check: price not above zero = ', COUNT(*)) FROM ProductVariants WHERE Price <= 0;

SELECT CONCAT('status: ', Status, ' = ', COUNT(*)) FROM Products GROUP BY Status;
SELECT CONCAT('variants per product: ', n, ' -> ', COUNT(*)) FROM
  (SELECT ProductId, COUNT(*) n FROM ProductVariants GROUP BY ProductId) d GROUP BY n ORDER BY n;
SELECT CONCAT('stock of published products: ', s, ' = ', COUNT(*)) FROM (
  SELECT CASE WHEN SUM(i.Quantity) = 0 THEN 'out' WHEN MAX(i.Quantity) <= 5 THEN 'low' ELSE 'in stock' END s
  FROM Products p JOIN ProductVariants v ON v.ProductId = p.Id JOIN InventoryItems i ON i.VariantId = v.Id
  WHERE p.Status = 'Published' GROUP BY p.Id) d GROUP BY s;
SELECT CONCAT('stock of variants: ', s, ' = ', COUNT(*)) FROM (
  SELECT CASE WHEN Quantity = 0 THEN 'out' WHEN Quantity <= 5 THEN 'low' ELSE 'in stock' END s FROM InventoryItems) d GROUP BY s;
SELECT CONCAT('lowest price per product: ', band, ' = ', COUNT(*)) FROM (
  SELECT CASE WHEN MIN(Price) < 150 THEN 'under 150 ILS' WHEN MIN(Price) < 600 THEN '150 to 599 ILS' ELSE '600 ILS and up' END band
  FROM ProductVariants GROUP BY ProductId) d GROUP BY band;
SELECT CONCAT('products in ', t.Name, ' = ', COUNT(p.Id)) FROM Categories c
  JOIN CategoryTranslations t ON t.CategoryId = c.Id AND t.LanguageCode = 'en'
  LEFT JOIN Products p ON p.CategoryId = c.Id OR p.CategoryId IN (SELECT Id FROM Categories s WHERE s.ParentId = c.Id)
  WHERE c.ParentId IS NULL GROUP BY t.Name ORDER BY t.Name;
SELECT CONCAT('picture megabytes (stored) = ', SUM(CAST(SizeBytes AS bigint)) / 1048576) FROM ProductImages;
