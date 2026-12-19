-- Stage 08: a larger data set for measuring the two dashboard endpoints (QUALITY_GATES.md): 2,000 customers,
-- 20,000 orders over 90 days with 1-3 lines each, 6,000 applied online charges and 400 recorded refunds.
-- Run it after tools/performance/catalog-data.sql, on a throwaway database that the API has started on once
-- (so that the administrator and the roles exist). Every value follows from the row number.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() NOT LIKE N'ECommerce[_]Test[_]%' THROW 50000, 'Only for a throwaway test database.', 1;
IF EXISTS (SELECT 1 FROM Orders) THROW 50001, 'The database already has orders.', 1;
BEGIN TRANSACTION;

-- Customers: copies of the administrator's row, with their own identity and the Customer role.
DECLARE @admin uniqueidentifier = (SELECT TOP (1) ur.UserId FROM AspNetUserRoles ur JOIN AspNetRoles r ON r.Id = ur.RoleId WHERE r.Name = 'Admin');
DECLARE @customerRole uniqueidentifier = (SELECT Id FROM AspNetRoles WHERE Name = 'Customer');
DECLARE @cols nvarchar(max) = (
    SELECT STRING_AGG(QUOTENAME(c.name), ',') FROM sys.columns c
    WHERE c.object_id = OBJECT_ID('AspNetUsers') AND c.is_computed = 0 AND c.system_type_id <> 189
      AND c.name NOT IN ('Id', 'Email', 'NormalizedEmail', 'UserName', 'NormalizedUserName', 'FullName'));
DECLARE @sql nvarchar(max) = N'
INSERT AspNetUsers (Id, Email, NormalizedEmail, UserName, NormalizedUserName, FullName, ' + @cols + N')
SELECT NEWID(), CONCAT(''perf-'', n.value, ''@example.com''), UPPER(CONCAT(''perf-'', n.value, ''@example.com'')),
       CONCAT(''perf-'', n.value, ''@example.com''), UPPER(CONCAT(''perf-'', n.value, ''@example.com'')),
       CONCAT(''Customer '', n.value), ' + @cols + N'
FROM AspNetUsers a CROSS JOIN GENERATE_SERIES(1, 2000) n WHERE a.Id = @admin';
EXEC sp_executesql @sql, N'@admin uniqueidentifier', @admin = @admin;
INSERT AspNetUserRoles (UserId, RoleId) SELECT Id, @customerRole FROM AspNetUsers WHERE Email LIKE 'perf-[0-9]%';

DECLARE @now datetime2 = SYSUTCDATETIME();
DECLARE @variants TABLE (rn int PRIMARY KEY, VariantId int, ProductId int, Sku nvarchar(64), Price decimal(18,2));
INSERT @variants SELECT ROW_NUMBER() OVER (ORDER BY v.Id), v.Id, v.ProductId, v.Sku, 50 + (v.Id % 20) * 10 FROM ProductVariants v;
DECLARE @variantCount int = (SELECT COUNT(*) FROM @variants);
DECLARE @customers TABLE (rn int PRIMARY KEY, Id uniqueidentifier, Name nvarchar(100), Email nvarchar(256));
INSERT @customers SELECT ROW_NUMBER() OVER (ORDER BY Email), Id, FullName, Email FROM AspNetUsers WHERE Email LIKE 'perf-[0-9]%';

-- Lines first, as a set: the order's subtotal is their sum.
SELECT n.value AS OrderNo, l.value AS LineIx, v.VariantId, v.ProductId, v.Sku, v.Price, 1 + (n.value + l.value) % 3 AS Quantity
INTO #lines
FROM GENERATE_SERIES(1, 20000) n
CROSS JOIN GENERATE_SERIES(1, 3) l
JOIN @variants v ON v.rn = 1 + ((n.value * 7 + l.value * 13) % @variantCount)
WHERE l.value <= 1 + (n.value % 3);

SELECT OrderNo, SUM(Price * Quantity) AS Subtotal INTO #totals FROM #lines GROUP BY OrderNo;

INSERT Orders (OrderNumber, CustomerId, Status, PaymentStatus, PaymentMethod, LanguageCode, IdempotencyKey, RequestHash,
    Subtotal, DiscountAmount, DeliveryFee, GrandTotal, TaxRate, TaxAmount, Currency, ShipRecipientName, ShipPhone, ShipCity,
    ShipStreet, ShipBuilding, CustomerName, CustomerEmail, SellerName, SellerEmail, SellerPhone, SellerAddress,
    PlacedAtUtc, PaidAtUtc, StockRestoredAtUtc, PaymentExpiresAtUtc)
SELECT CONCAT('ORD-P', t.OrderNo), c.Id,
    x.Status, x.PayStatus, x.Method, 'en', NEWID(), CONVERT(binary(32), 0),
    t.Subtotal, 0, 30, t.Subtotal + 30, 18, ROUND((t.Subtotal + 30) * 18 / 118, 2), 'ILS',
    c.Name, '0501234567', 'Haifa', 'Herzl', '12', c.Name, c.Email, 'Store', 'shop@example.com', '03', 'Main street',
    x.Placed, CASE WHEN x.PayStatus = 'Paid' THEN DATEADD(minute, 5, x.Placed) END,
    CASE WHEN x.Status = 'Cancelled' THEN DATEADD(minute, 10, x.Placed) END,
    CASE WHEN x.Status = 'PendingPayment' THEN DATEADD(minute, 30, x.Placed) END
FROM #totals t
JOIN @customers c ON c.rn = 1 + (t.OrderNo % 2000)
CROSS APPLY (SELECT DATEADD(minute, -(t.OrderNo * 389) % (90 * 24 * 60), @now) AS Placed) p
CROSS APPLY (SELECT
    CASE WHEN t.OrderNo % 20 = 0 THEN 'Cancelled' WHEN t.OrderNo % 17 = 0 THEN 'PendingPayment'
         WHEN t.OrderNo % 3 = 0 THEN 'Delivered' WHEN t.OrderNo % 3 = 1 THEN 'Confirmed' ELSE 'Shipped' END AS Status,
    CASE WHEN t.OrderNo % 20 = 0 THEN 'Voided' WHEN t.OrderNo % 17 = 0 OR t.OrderNo % 3 = 2 THEN 'Pending' ELSE 'Paid' END AS PayStatus,
    CASE WHEN t.OrderNo % 20 = 0 OR (t.OrderNo % 3 = 2 AND t.OrderNo % 17 <> 0) THEN 'CashOnDelivery' ELSE 'Electronic' END AS Method,
    p.Placed) x(Status, PayStatus, Method, Placed);

INSERT OrderItems (OrderId, VariantId, ProductId, Sku, ProductNameEn, UnitPrice, Quantity, LineTotal)
SELECT o.Id, l.VariantId, l.ProductId, l.Sku, CONCAT('Product ', l.ProductId), l.Price, l.Quantity, l.Price * l.Quantity
FROM #lines l JOIN Orders o ON o.OrderNumber = CONCAT('ORD-P', l.OrderNo);

INSERT PaymentAttempts (OrderId, SessionReference, ProviderTransactionId, Amount, Currency, Status, IsApplied, NeedsRefund, CreatedAtUtc, CompletedAtUtc)
SELECT TOP (6000) o.Id, CONCAT('sess-p', o.Id), CONCAT('tx-p', o.Id), o.GrandTotal, 'ILS', 'Succeeded', 1, 0, o.PaidAtUtc, o.PaidAtUtc
FROM Orders o WHERE o.PaymentMethod = 'Electronic' AND o.PaymentStatus = 'Paid' AND o.OrderNumber LIKE 'ORD-P%' ORDER BY o.Id;

INSERT Refunds (OrderId, PaymentAttemptId, Amount, Note, RecordedByUserId, RecordedAtUtc)
SELECT TOP (400) a.OrderId, a.Id, a.Amount, 'perf', @admin, DATEADD(hour, 3, a.CompletedAtUtc)
FROM PaymentAttempts a WHERE a.SessionReference LIKE 'sess-p%' AND a.Id % 15 = 0 ORDER BY a.Id;

COMMIT;
SELECT (SELECT COUNT(*) FROM Orders) AS Orders, (SELECT COUNT(*) FROM OrderItems) AS Lines,
       (SELECT COUNT(*) FROM PaymentAttempts) AS Attempts, (SELECT COUNT(*) FROM Refunds) AS Refunds,
       (SELECT COUNT(*) FROM AspNetUsers) AS Users;
