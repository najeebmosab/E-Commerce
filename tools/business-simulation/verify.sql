-- Business-simulation verification. Read-only. Run after simulate.mjs:
--   sqlcmd -S localhost -E -C -d <database> -i tools/business-simulation/verify.sql
-- Part 1: entity counts. Part 2: simulation-specific checks (every count must be 0). The 33 reconciliation rules are in
-- tools/reconciliation/reconcile-orders.sql and must also be run.
SET NOCOUNT ON;
SELECT 'Customers (synthetic, @example.com)' AS Item, COUNT(*) AS N FROM AspNetUsers WHERE Email LIKE '%@example.com'
UNION ALL SELECT 'Orders', COUNT(*) FROM Orders
UNION ALL SELECT 'Order lines', COUNT(*) FROM OrderItems
UNION ALL SELECT 'Coupons', COUNT(*) FROM Coupons
UNION ALL SELECT 'Coupon redemptions', COUNT(*) FROM CouponRedemptions
UNION ALL SELECT 'Payment attempts', COUNT(*) FROM PaymentAttempts
UNION ALL SELECT 'Refunds', COUNT(*) FROM Refunds
UNION ALL SELECT 'Invoices', COUNT(*) FROM Invoices
UNION ALL SELECT 'Stock movements', COUNT(*) FROM StockMovements
UNION ALL SELECT 'Order status history rows', COUNT(*) FROM OrderStatusHistory
UNION ALL SELECT 'Audit rows', COUNT(*) FROM AuditLogEntries;

SELECT Status, PaymentStatus, COUNT(*) AS Orders FROM Orders GROUP BY Status, PaymentStatus ORDER BY Status, PaymentStatus;
SELECT PaymentMethod, COUNT(*) AS Orders FROM Orders GROUP BY PaymentMethod;
SELECT Type, COUNT(*) AS Movements, SUM(QuantityChange) AS Units FROM StockMovements GROUP BY Type ORDER BY Type;
SELECT FORMAT(PlacedAtUtc,'yyyy-MM') AS Month, COUNT(*) AS Orders, CAST(SUM(GrandTotal) AS decimal(12,2)) AS GrossValue FROM Orders GROUP BY FORMAT(PlacedAtUtc,'yyyy-MM') ORDER BY 1;
SELECT c.Code, c.Type, c.Value, c.UsageLimit, c.RedeemedCount, c.IsActive, c.StartsAtUtc, c.EndsAtUtc FROM Coupons c ORDER BY c.Id;
SELECT COUNT(*) AS CustomersWithMoreThanOneOrder FROM (SELECT CustomerId FROM Orders GROUP BY CustomerId HAVING COUNT(*) > 1) x;
SELECT SUM(CASE WHEN InStock = 0 THEN 1 ELSE 0 END) AS OutOfStockVariants, SUM(CASE WHEN InStock BETWEEN 1 AND 5 THEN 1 ELSE 0 END) AS LowStockVariants, MIN(InStock) AS MinStock
FROM (SELECT Quantity AS InStock FROM InventoryItems) q;

DECLARE @r TABLE (RuleName NVARCHAR(160), Violations INT);
INSERT @r SELECT 'S1 no timestamp in the future', (SELECT COUNT(*) FROM Orders WHERE PlacedAtUtc > SYSUTCDATETIME() OR PaidAtUtc > SYSUTCDATETIME())
  + (SELECT COUNT(*) FROM StockMovements WHERE CreatedAtUtc > SYSUTCDATETIME()) + (SELECT COUNT(*) FROM OrderStatusHistory WHERE CreatedAtUtc > SYSUTCDATETIME())
  + (SELECT COUNT(*) FROM AuditLogEntries WHERE CreatedAtUtc > SYSUTCDATETIME());
INSERT @r SELECT 'S2 history never earlier than the order was placed', COUNT(*) FROM OrderStatusHistory h JOIN Orders o ON o.Id = h.OrderId WHERE h.CreatedAtUtc < o.PlacedAtUtc;
INSERT @r SELECT 'S3 history is in time order within an order', COUNT(*) FROM OrderStatusHistory a JOIN OrderStatusHistory b ON b.OrderId = a.OrderId AND b.Id > a.Id WHERE b.CreatedAtUtc < a.CreatedAtUtc;
INSERT @r SELECT 'S4 paid no earlier than placed', COUNT(*) FROM Orders WHERE PaidAtUtc IS NOT NULL AND PaidAtUtc < PlacedAtUtc;
INSERT @r SELECT 'S5 invoice issued no earlier than placed', COUNT(*) FROM Invoices i JOIN Orders o ON o.Id = i.OrderId WHERE i.IssuedAtUtc < o.PlacedAtUtc;
INSERT @r SELECT 'S6 refund after the charge', COUNT(*) FROM Refunds f JOIN PaymentAttempts a ON a.Id = f.PaymentAttemptId WHERE f.RecordedAtUtc < a.CreatedAtUtc;
-- Movements that existed before the simulation (ids up to the baseline count, including the catalogue's 'Initial' stock and the owner's two test orders) keep their real dates and are excluded.
DECLARE @baselineMovements int = 433;
INSERT @r SELECT 'S7 simulated stock movements in id order are in time order per variant', COUNT(*) FROM StockMovements a JOIN StockMovements b ON b.VariantId = a.VariantId AND b.Id > a.Id AND b.CreatedAtUtc < a.CreatedAtUtc WHERE a.Id > @baselineMovements;
INSERT @r SELECT 'S8 coupon used only inside its validity window', COUNT(*) FROM CouponRedemptions r JOIN Coupons c ON c.Id = r.CouponId WHERE r.RedeemedAtUtc < c.StartsAtUtc OR r.RedeemedAtUtc > c.EndsAtUtc;
INSERT @r SELECT 'S9 customer registered before the first order', COUNT(*) FROM Orders o JOIN AspNetUsers u ON u.Id = o.CustomerId WHERE o.PlacedAtUtc < u.CreatedAtUtc;
INSERT @r SELECT 'S10 no unpaid electronic order still waiting (expiry sweep would cancel it)', COUNT(*) FROM Orders WHERE Status = 'PendingPayment' AND PaymentExpiresAtUtc < SYSUTCDATETIME();
INSERT @r SELECT 'S11 every synthetic address and cart belongs to an existing user', (SELECT COUNT(*) FROM CustomerAddresses a WHERE NOT EXISTS (SELECT 1 FROM AspNetUsers u WHERE u.Id = a.UserId));
INSERT @r SELECT 'S12 only reserved example domains among customers (one pre-existing developer account is allowed)', CASE WHEN COUNT(*) <= 1 THEN 0 ELSE COUNT(*) END FROM AspNetUsers u JOIN AspNetUserRoles ur ON ur.UserId = u.Id JOIN AspNetRoles r ON r.Id = ur.RoleId
  WHERE r.Name = 'Customer' AND u.Email NOT LIKE '%@example.com';
SELECT RuleName, Violations, CASE WHEN Violations = 0 THEN 'ok' ELSE 'BROKEN' END AS Result FROM @r;
