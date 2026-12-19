-- Stage 07 and Stage 08 database reconciliation. Read-only: every query lists the rows that BREAK a rule, so a healthy
-- database returns no rows at all. Run it against a disposable test database only, for example:
--   sqlcmd -S localhost -E -C -d ECommerce_Test_E2E -i tools/reconciliation/reconcile-orders.sql
-- The final query prints one line per rule with its number of violations; every count must be 0.
SET NOCOUNT ON;

DECLARE @r TABLE (RuleName NVARCHAR(120), Violations INT);

-- R1 Stock is never negative.
INSERT @r SELECT 'R1 no negative stock', COUNT(*) FROM InventoryItems WHERE Quantity < 0;

-- R2 Stock equals what the latest movement of the variant says it is.
INSERT @r SELECT 'R2 stock equals the latest movement', COUNT(*)
FROM InventoryItems i
CROSS APPLY (SELECT TOP (1) m.QuantityAfter FROM StockMovements m WHERE m.VariantId = i.VariantId ORDER BY m.Id DESC) last
WHERE last.QuantityAfter <> i.Quantity;

-- R3 Every order line took its stock exactly once.
INSERT @r SELECT 'R3 one OrderPlaced movement per order line', COUNT(*)
FROM OrderItems oi
WHERE (SELECT COUNT(*) FROM StockMovements m WHERE m.OrderId = oi.OrderId AND m.VariantId = oi.VariantId AND m.Type = 'OrderPlaced') <> 1
   OR (SELECT SUM(-m.QuantityChange) FROM StockMovements m WHERE m.OrderId = oi.OrderId AND m.VariantId = oi.VariantId AND m.Type = 'OrderPlaced') <> oi.Quantity;

-- R4 A cancelled order gave every line back exactly once; an order that is not cancelled gave nothing back.
INSERT @r SELECT 'R4 stock restored exactly once for cancelled orders only', COUNT(*)
FROM OrderItems oi JOIN Orders o ON o.Id = oi.OrderId
WHERE (SELECT COUNT(*) FROM StockMovements m WHERE m.OrderId = oi.OrderId AND m.VariantId = oi.VariantId AND m.Type = 'OrderCancelled')
      <> CASE WHEN o.Status = 'Cancelled' THEN 1 ELSE 0 END;
INSERT @r SELECT 'R4b cancelled orders carry StockRestoredAtUtc', COUNT(*)
FROM Orders WHERE (Status = 'Cancelled' AND StockRestoredAtUtc IS NULL) OR (Status <> 'Cancelled' AND StockRestoredAtUtc IS NOT NULL);

-- R5 A coupon's counter equals the redemptions that were not released, and never exceeds its limit.
INSERT @r SELECT 'R5 coupon RedeemedCount equals live redemptions', COUNT(*)
FROM Coupons c
WHERE c.RedeemedCount <> (SELECT COUNT(*) FROM CouponRedemptions r WHERE r.CouponId = c.Id AND r.ReleasedAtUtc IS NULL);
INSERT @r SELECT 'R5b coupon never over its usage limit', COUNT(*) FROM Coupons WHERE UsageLimit IS NOT NULL AND RedeemedCount > UsageLimit;
INSERT @r SELECT 'R5c redemption released only for a cancelled order', COUNT(*)
FROM CouponRedemptions r JOIN Orders o ON o.Id = r.OrderId WHERE (r.ReleasedAtUtc IS NOT NULL) AND o.Status <> 'Cancelled';

-- R6 Money: the total is the subtotal less the discount plus delivery, and tax is part of it.
INSERT @r SELECT 'R6 total = subtotal - discount + delivery', COUNT(*)
FROM Orders WHERE GrandTotal <> Subtotal - DiscountAmount + DeliveryFee;
INSERT @r SELECT 'R6b subtotal = sum of lines', COUNT(*)
FROM Orders o WHERE o.Subtotal <> (SELECT SUM(LineTotal) FROM OrderItems i WHERE i.OrderId = o.Id);

-- R7 A paid order says when it was paid; cash is paid only on delivery.
INSERT @r SELECT 'R7 Paid has PaidAtUtc', COUNT(*) FROM Orders WHERE (PaymentStatus = 'Paid') AND PaidAtUtc IS NULL AND GrandTotal > 0;
INSERT @r SELECT 'R7b cash on delivery is Paid only when Delivered', COUNT(*)
FROM Orders WHERE PaymentMethod = 'CashOnDelivery' AND PaymentStatus = 'Paid' AND Status <> 'Delivered' AND GrandTotal > 0;

-- R8 An electronic payment is applied at most once per order, and an order Paid by money has exactly one applied charge.
INSERT @r SELECT 'R8 at most one applied charge per order', COUNT(*)
FROM (SELECT OrderId FROM PaymentAttempts WHERE IsApplied = 1 GROUP BY OrderId HAVING COUNT(*) > 1) x;
INSERT @r SELECT 'R8b Paid electronic orders have one applied charge of the order total', COUNT(*)
FROM Orders o
WHERE o.PaymentMethod = 'Electronic' AND o.GrandTotal > 0 AND o.PaymentStatus = 'Paid'
  AND (SELECT COUNT(*) FROM PaymentAttempts a WHERE a.OrderId = o.Id AND a.IsApplied = 1 AND a.Amount = o.GrandTotal) <> 1;
INSERT @r SELECT 'R8c a transaction id is used by one attempt only', COUNT(*)
FROM (SELECT ProviderTransactionId FROM PaymentAttempts WHERE ProviderTransactionId IS NOT NULL GROUP BY ProviderTransactionId HAVING COUNT(*) > 1) x;
INSERT @r SELECT 'R8d a notification event is stored once', COUNT(*)
FROM (SELECT EventId FROM PaymentNotifications GROUP BY EventId HAVING COUNT(*) > 1) x;

-- R9 Every order has a history, and its last row agrees with its state.
INSERT @r SELECT 'R9 every order has history', COUNT(*) FROM Orders o WHERE NOT EXISTS (SELECT 1 FROM OrderStatusHistory h WHERE h.OrderId = o.Id);
INSERT @r SELECT 'R9b last history row equals the order state', COUNT(*)
FROM Orders o
CROSS APPLY (SELECT TOP (1) h.ToStatus, h.PaymentStatusAfter FROM OrderStatusHistory h WHERE h.OrderId = o.Id ORDER BY h.Id DESC) last
WHERE last.ToStatus <> o.Status OR last.PaymentStatusAfter <> o.PaymentStatus;

-- R10 A confirmed order has exactly one invoice; a cancelled one has it marked cancelled.
INSERT @r SELECT 'R10 one invoice per confirmed order', COUNT(*)
FROM Orders o WHERE (SELECT COUNT(*) FROM Invoices i WHERE i.OrderId = o.Id) > 1
   OR (o.Status IN ('Confirmed','Processing','Shipped','Delivered','DeliveryFailed') AND (SELECT COUNT(*) FROM Invoices i WHERE i.OrderId = o.Id) <> 1);
INSERT @r SELECT 'R10b cancelled order has no live invoice', COUNT(*)
FROM Orders o JOIN Invoices i ON i.OrderId = o.Id WHERE o.Status = 'Cancelled' AND i.CancelledAtUtc IS NULL;

-- R11 A refund exists only for a charge that was flagged, and only once.
INSERT @r SELECT 'R11 refund only for a flagged charge', COUNT(*)
FROM Refunds f JOIN PaymentAttempts a ON a.Id = f.PaymentAttemptId WHERE a.NeedsRefund = 0 AND a.IsApplied = 0;
INSERT @r SELECT 'R11b one refund per charge', COUNT(*)
FROM (SELECT PaymentAttemptId FROM Refunds GROUP BY PaymentAttemptId HAVING COUNT(*) > 1) x;

-- R12 Each order event is e-mailed at most once.
INSERT @r SELECT 'R12 one e-mail per order event', COUNT(*)
FROM (SELECT OrderId, Type FROM EmailOutbox GROUP BY OrderId, Type HAVING COUNT(*) > 1) x;

-- R13 A pending-payment order is electronic and not yet paid.
INSERT @r SELECT 'R13 PendingPayment is unpaid electronic', COUNT(*)
FROM Orders WHERE Status = 'PendingPayment' AND (PaymentMethod <> 'Electronic' OR PaymentStatus <> 'Pending');

-- R14 (Stage 08) Dashboard inputs. Revenue is counted by PaidAtUtc, so a Paid order must have one, and an
-- order that was never paid must not; a refund is recorded after the charge it returns.
INSERT @r SELECT 'R14 a Paid order has PaidAtUtc', COUNT(*) FROM Orders WHERE PaymentStatus = 'Paid' AND PaidAtUtc IS NULL;
INSERT @r SELECT 'R14b an unpaid, pending or failed order has no PaidAtUtc', COUNT(*)
FROM Orders WHERE PaidAtUtc IS NOT NULL AND PaymentStatus IN ('Pending','Failed');
INSERT @r SELECT 'R14c no refund is recorded before its charge was paid', COUNT(*)
FROM Refunds f JOIN PaymentAttempts a ON a.Id = f.PaymentAttemptId JOIN Orders o ON o.Id = a.OrderId
WHERE a.IsApplied = 1 AND o.PaidAtUtc IS NOT NULL AND f.RecordedAtUtc < o.PaidAtUtc;

-- R15 (Stage 08) A deactivated customer has a deactivation time, no open session, and an active one has no time.
INSERT @r SELECT 'R15 IsActive agrees with DeactivatedAtUtc', COUNT(*)
FROM AspNetUsers WHERE (IsActive = 1 AND DeactivatedAtUtc IS NOT NULL) OR (IsActive = 0 AND DeactivatedAtUtc IS NULL);
INSERT @r SELECT 'R15b a deactivated user has no open session', COUNT(*)
FROM AuthSessions s JOIN AspNetUsers u ON u.Id = s.UserId WHERE u.IsActive = 0 AND s.RevokedAtUtc IS NULL;
INSERT @r SELECT 'R15c an Admin account is never deactivated', COUNT(*)
FROM AspNetUsers u JOIN AspNetUserRoles ur ON ur.UserId = u.Id JOIN AspNetRoles r ON r.Id = ur.RoleId
WHERE r.Name = 'Admin' AND u.IsActive = 0;

-- R16 (Stage 08) There is exactly one settings row, in range; the activity log holds no secrets.
INSERT @r SELECT 'R16 exactly one settings row', ABS((SELECT COUNT(*) FROM StoreSettings) - 1);
INSERT @r SELECT 'R16b settings are in range', COUNT(*) FROM StoreSettings
WHERE TaxRate NOT BETWEEN 0 AND 100 OR DeliveryFee < 0 OR LowStockThreshold < 0 OR FreeDeliveryThreshold < 0;
INSERT @r SELECT 'R16c audit details hold no password, token or hash', COUNT(*)
FROM AuditLogEntries WHERE DetailsJson LIKE '%password%' OR DetailsJson LIKE '%token%' OR DetailsJson LIKE '%hash%';

-- For comparing with the dashboard (all-time figures): gross, refunded on counted charges, net.
SELECT
  (SELECT COALESCE(SUM(GrandTotal), 0) FROM Orders WHERE PaidAtUtc IS NOT NULL) AS Gross,
  (SELECT COALESCE(SUM(f.Amount), 0) FROM Refunds f JOIN PaymentAttempts a ON a.Id = f.PaymentAttemptId WHERE a.IsApplied = 1) AS Refunded,
  (SELECT COALESCE(SUM(GrandTotal), 0) FROM Orders WHERE PaidAtUtc IS NOT NULL)
    - (SELECT COALESCE(SUM(f.Amount), 0) FROM Refunds f JOIN PaymentAttempts a ON a.Id = f.PaymentAttemptId WHERE a.IsApplied = 1) AS Net,
  (SELECT COUNT(*) FROM Orders WHERE Status NOT IN ('Cancelled','PendingPayment')) AS CountedOrders,
  (SELECT COUNT(*) FROM AspNetUserRoles ur JOIN AspNetRoles r ON r.Id = ur.RoleId WHERE r.Name = 'Customer') AS Customers;

SELECT RuleName, Violations, CASE WHEN Violations = 0 THEN 'ok' ELSE 'BROKEN' END AS Result FROM @r;
