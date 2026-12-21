-- Compares ECommerce_Dev with the restored pre-simulation backup (ECommerce_Test_Baseline): catalogue and identity tables must be byte-identical,
-- and every pre-existing row of the tables the simulation extends must be unchanged. Read-only.
SET NOCOUNT ON;
DECLARE @t TABLE (Item NVARCHAR(80), Baseline BIGINT, Now BIGINT, Result NVARCHAR(12));
-- catalogue and reference data: checksum of every column of every row
INSERT @t SELECT 'Products', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.Products), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.Products), '';
INSERT @t SELECT 'ProductTranslations', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.ProductTranslations), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.ProductTranslations), '';
INSERT @t SELECT 'ProductVariants', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.ProductVariants), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.ProductVariants), '';
INSERT @t SELECT 'ProductImages', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.ProductImages), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.ProductImages), '';
INSERT @t SELECT 'ProductImageTranslations', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.ProductImageTranslations), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.ProductImageTranslations), '';
INSERT @t SELECT 'Categories', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.Categories), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.Categories), '';
INSERT @t SELECT 'CategoryTranslations', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.CategoryTranslations), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.CategoryTranslations), '';
INSERT @t SELECT 'Brands', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.Brands), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.Brands), '';
INSERT @t SELECT 'ProductOptionValues', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.ProductOptionValues), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.ProductOptionValues), '';
INSERT @t SELECT 'AspNetRoles', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.AspNetRoles), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.AspNetRoles), '';
INSERT @t SELECT 'StoreSettings', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.StoreSettings), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.StoreSettings), '';
-- existing accounts: identical credentials, names, flags (the two pre-existing users)
INSERT @t SELECT 'AspNetUsers (2 existing, incl. password hashes)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.AspNetUsers), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.AspNetUsers b WHERE b.Id IN (SELECT Id FROM ECommerce_Test_Baseline.dbo.AspNetUsers)), '';
INSERT @t SELECT 'Orders (2 existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.Orders), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.Orders WHERE Id IN (SELECT Id FROM ECommerce_Test_Baseline.dbo.Orders)), '';
INSERT @t SELECT 'OrderItems (existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.OrderItems), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.OrderItems WHERE Id IN (SELECT Id FROM ECommerce_Test_Baseline.dbo.OrderItems)), '';
INSERT @t SELECT 'StockMovements (existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.StockMovements), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.StockMovements WHERE Id IN (SELECT Id FROM ECommerce_Test_Baseline.dbo.StockMovements)), '';
INSERT @t SELECT 'Invoices (existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.Invoices), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.Invoices WHERE Id IN (SELECT Id FROM ECommerce_Test_Baseline.dbo.Invoices)), '';
INSERT @t SELECT 'AuditLogEntries (existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Test_Baseline.dbo.AuditLogEntries), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM ECommerce_Dev.dbo.AuditLogEntries WHERE Id IN (SELECT Id FROM ECommerce_Test_Baseline.dbo.AuditLogEntries)), '';
UPDATE @t SET Result = CASE WHEN Baseline = Now OR (Baseline IS NULL AND Now IS NULL) THEN 'identical' ELSE 'CHANGED' END;
SELECT * FROM @t;
SELECT 'Products/variants/images/categories/brands row counts equal' AS Item,
  CASE WHEN (SELECT COUNT(*) FROM ECommerce_Test_Baseline.dbo.Products)=(SELECT COUNT(*) FROM ECommerce_Dev.dbo.Products)
        AND (SELECT COUNT(*) FROM ECommerce_Test_Baseline.dbo.ProductVariants)=(SELECT COUNT(*) FROM ECommerce_Dev.dbo.ProductVariants)
        AND (SELECT COUNT(*) FROM ECommerce_Test_Baseline.dbo.ProductImages)=(SELECT COUNT(*) FROM ECommerce_Dev.dbo.ProductImages)
        AND (SELECT COUNT(*) FROM ECommerce_Test_Baseline.dbo.Categories)=(SELECT COUNT(*) FROM ECommerce_Dev.dbo.Categories)
        AND (SELECT COUNT(*) FROM ECommerce_Test_Baseline.dbo.Brands)=(SELECT COUNT(*) FROM ECommerce_Dev.dbo.Brands) THEN 'yes' ELSE 'NO' END AS Result;
-- Inventory: every change to an EXISTING variant's quantity, summarised
SELECT COUNT(*) AS VariantsWithChangedStock, SUM(CASE WHEN n.Quantity > b.Quantity THEN 1 ELSE 0 END) AS Increased, SUM(CASE WHEN n.Quantity < b.Quantity THEN 1 ELSE 0 END) AS Decreased,
  SUM(n.Quantity - b.Quantity) AS NetUnitChange
FROM ECommerce_Test_Baseline.dbo.InventoryItems b JOIN ECommerce_Dev.dbo.InventoryItems n ON n.VariantId = b.VariantId WHERE n.Quantity <> b.Quantity;
SELECT 'Published variants with stock 0 (before)' AS Item, COUNT(*) AS N FROM ECommerce_Test_Baseline.dbo.InventoryItems i JOIN ECommerce_Test_Baseline.dbo.ProductVariants v ON v.Id=i.VariantId JOIN ECommerce_Test_Baseline.dbo.Products p ON p.Id=v.ProductId WHERE p.Status='Published' AND i.Quantity=0
UNION ALL SELECT 'Published variants with stock 0 (after)', COUNT(*) FROM ECommerce_Dev.dbo.InventoryItems i JOIN ECommerce_Dev.dbo.ProductVariants v ON v.Id=i.VariantId JOIN ECommerce_Dev.dbo.Products p ON p.Id=v.ProductId WHERE p.Status='Published' AND i.Quantity=0
UNION ALL SELECT 'Published variants with stock 1-5 (after)', COUNT(*) FROM ECommerce_Dev.dbo.InventoryItems i JOIN ECommerce_Dev.dbo.ProductVariants v ON v.Id=i.VariantId JOIN ECommerce_Dev.dbo.Products p ON p.Id=v.ProductId WHERE p.Status='Published' AND i.Quantity BETWEEN 1 AND 5
UNION ALL SELECT 'Published variants with stock >= 6 (after)', COUNT(*) FROM ECommerce_Dev.dbo.InventoryItems i JOIN ECommerce_Dev.dbo.ProductVariants v ON v.Id=i.VariantId JOIN ECommerce_Dev.dbo.Products p ON p.Id=v.ProductId WHERE p.Status='Published' AND i.Quantity>=6;
