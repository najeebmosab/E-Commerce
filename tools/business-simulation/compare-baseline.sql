-- Compares a database with a restored copy of its pre-simulation backup: catalogue and identity tables must be byte-identical,
-- and every pre-existing row of the tables the simulation extends must be unchanged. Read-only (only table variables are written).
--   sqlcmd -S localhost -E -C -i compare-baseline.sql -v BaselineDb=<restored backup copy> TargetDb=<database to check>
-- The restored copy is temporary: restore the backup under a throw-away name, run this, drop the copy. No credential or data is stored in this file.
SET NOCOUNT ON;
DECLARE @t TABLE (Item NVARCHAR(80), Baseline BIGINT, Now BIGINT, Result NVARCHAR(12));
-- catalogue and reference data: checksum of every column of every row
INSERT @t SELECT 'Products', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.Products), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.Products), '';
INSERT @t SELECT 'ProductTranslations', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.ProductTranslations), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.ProductTranslations), '';
INSERT @t SELECT 'ProductVariants', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.ProductVariants), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.ProductVariants), '';
INSERT @t SELECT 'ProductImages', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.ProductImages), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.ProductImages), '';
INSERT @t SELECT 'ProductImageTranslations', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.ProductImageTranslations), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.ProductImageTranslations), '';
INSERT @t SELECT 'Categories', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.Categories), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.Categories), '';
INSERT @t SELECT 'CategoryTranslations', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.CategoryTranslations), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.CategoryTranslations), '';
INSERT @t SELECT 'Brands', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.Brands), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.Brands), '';
INSERT @t SELECT 'ProductOptionValues', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.ProductOptionValues), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.ProductOptionValues), '';
INSERT @t SELECT 'AspNetRoles', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.AspNetRoles), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.AspNetRoles), '';
INSERT @t SELECT 'StoreSettings', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.StoreSettings), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.StoreSettings), '';
-- existing accounts: identical credentials, names, flags (the two pre-existing users)
INSERT @t SELECT 'AspNetUsers (2 existing, incl. password hashes)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.AspNetUsers), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.AspNetUsers b WHERE b.Id IN (SELECT Id FROM $(BaselineDb).dbo.AspNetUsers)), '';
INSERT @t SELECT 'Orders (2 existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.Orders), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.Orders WHERE Id IN (SELECT Id FROM $(BaselineDb).dbo.Orders)), '';
INSERT @t SELECT 'OrderItems (existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.OrderItems), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.OrderItems WHERE Id IN (SELECT Id FROM $(BaselineDb).dbo.OrderItems)), '';
INSERT @t SELECT 'StockMovements (existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.StockMovements), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.StockMovements WHERE Id IN (SELECT Id FROM $(BaselineDb).dbo.StockMovements)), '';
INSERT @t SELECT 'Invoices (existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.Invoices), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.Invoices WHERE Id IN (SELECT Id FROM $(BaselineDb).dbo.Invoices)), '';
INSERT @t SELECT 'AuditLogEntries (existing)', (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(BaselineDb).dbo.AuditLogEntries), (SELECT CHECKSUM_AGG(BINARY_CHECKSUM(*)) FROM $(TargetDb).dbo.AuditLogEntries WHERE Id IN (SELECT Id FROM $(BaselineDb).dbo.AuditLogEntries)), '';
UPDATE @t SET Result = CASE WHEN Baseline = Now OR (Baseline IS NULL AND Now IS NULL) THEN 'identical' ELSE 'CHANGED' END;
SELECT * FROM @t;
SELECT 'Products/variants/images/categories/brands row counts equal' AS Item,
  CASE WHEN (SELECT COUNT(*) FROM $(BaselineDb).dbo.Products)=(SELECT COUNT(*) FROM $(TargetDb).dbo.Products)
        AND (SELECT COUNT(*) FROM $(BaselineDb).dbo.ProductVariants)=(SELECT COUNT(*) FROM $(TargetDb).dbo.ProductVariants)
        AND (SELECT COUNT(*) FROM $(BaselineDb).dbo.ProductImages)=(SELECT COUNT(*) FROM $(TargetDb).dbo.ProductImages)
        AND (SELECT COUNT(*) FROM $(BaselineDb).dbo.Categories)=(SELECT COUNT(*) FROM $(TargetDb).dbo.Categories)
        AND (SELECT COUNT(*) FROM $(BaselineDb).dbo.Brands)=(SELECT COUNT(*) FROM $(TargetDb).dbo.Brands) THEN 'yes' ELSE 'NO' END AS Result;
-- Inventory: every change to an EXISTING variant's quantity, summarised
SELECT COUNT(*) AS VariantsWithChangedStock, SUM(CASE WHEN n.Quantity > b.Quantity THEN 1 ELSE 0 END) AS Increased, SUM(CASE WHEN n.Quantity < b.Quantity THEN 1 ELSE 0 END) AS Decreased,
  SUM(n.Quantity - b.Quantity) AS NetUnitChange
FROM $(BaselineDb).dbo.InventoryItems b JOIN $(TargetDb).dbo.InventoryItems n ON n.VariantId = b.VariantId WHERE n.Quantity <> b.Quantity;
SELECT 'Published variants with stock 0 (before)' AS Item, COUNT(*) AS N FROM $(BaselineDb).dbo.InventoryItems i JOIN $(BaselineDb).dbo.ProductVariants v ON v.Id=i.VariantId JOIN $(BaselineDb).dbo.Products p ON p.Id=v.ProductId WHERE p.Status='Published' AND i.Quantity=0
UNION ALL SELECT 'Published variants with stock 0 (after)', COUNT(*) FROM $(TargetDb).dbo.InventoryItems i JOIN $(TargetDb).dbo.ProductVariants v ON v.Id=i.VariantId JOIN $(TargetDb).dbo.Products p ON p.Id=v.ProductId WHERE p.Status='Published' AND i.Quantity=0
UNION ALL SELECT 'Published variants with stock 1-5 (after)', COUNT(*) FROM $(TargetDb).dbo.InventoryItems i JOIN $(TargetDb).dbo.ProductVariants v ON v.Id=i.VariantId JOIN $(TargetDb).dbo.Products p ON p.Id=v.ProductId WHERE p.Status='Published' AND i.Quantity BETWEEN 1 AND 5
UNION ALL SELECT 'Published variants with stock >= 6 (after)', COUNT(*) FROM $(TargetDb).dbo.InventoryItems i JOIN $(TargetDb).dbo.ProductVariants v ON v.Id=i.VariantId JOIN $(TargetDb).dbo.Products p ON p.Id=v.ProductId WHERE p.Status='Published' AND i.Quantity>=6;
