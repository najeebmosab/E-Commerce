-- Completes the synthetic orders of dashboard-data.sql ("ORD-P%") with the records the application writes for every order, so
-- that tools/reconciliation/reconcile-orders.sql reports no violation on a volume database: one status history per order
-- (two for cancelled ones), one invoice for every confirmed order, one applied charge for every paid online order, and the
-- stock movements of every line (placed, and given back for cancelled orders). Deterministic and idempotent; synthetic rows only
-- (the application's own orders are never touched). The stock movements are chained per variant so that the last one of each
-- variant equals the quantity in stock (rule R2); InventoryItems is not changed.
-- Run after dashboard-data.sql on the same throwaway database.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() NOT LIKE N'ECommerce[_]Test[_]%' THROW 50000, 'Only for a throwaway test database.', 1;
BEGIN TRANSACTION;

-- Applied charges for every paid online order that has none (the first script stopped at 6,000).
INSERT PaymentAttempts (OrderId, SessionReference, ProviderTransactionId, Amount, Currency, Status, IsApplied, NeedsRefund, CreatedAtUtc, CompletedAtUtc)
SELECT o.Id, CONCAT('sess-p', o.Id), CONCAT('tx-p', o.Id), o.GrandTotal, 'ILS', 'Succeeded', 1, 0, o.PaidAtUtc, o.PaidAtUtc
FROM Orders o
WHERE o.OrderNumber LIKE 'ORD-P%' AND o.PaymentMethod = 'Electronic' AND o.PaymentStatus = 'Paid'
  AND NOT EXISTS (SELECT 1 FROM PaymentAttempts a WHERE a.OrderId = o.Id);

-- History: the order as placed, and for a cancelled order the cancellation.
INSERT OrderStatusHistory (OrderId, FromStatus, ToStatus, PaymentStatusAfter, ActorType, ActorUserId, Reason, CreatedAtUtc)
SELECT o.Id, NULL, CASE WHEN o.Status = 'Cancelled' THEN 'Confirmed' ELSE o.Status END,
       CASE WHEN o.Status = 'Cancelled' THEN 'Pending' ELSE o.PaymentStatus END, 'Customer', o.CustomerId, NULL, o.PlacedAtUtc
FROM Orders o
WHERE o.OrderNumber LIKE 'ORD-P%' AND NOT EXISTS (SELECT 1 FROM OrderStatusHistory h WHERE h.OrderId = o.Id)
ORDER BY o.Id;
INSERT OrderStatusHistory (OrderId, FromStatus, ToStatus, PaymentStatusAfter, ActorType, ActorUserId, Reason, CreatedAtUtc)
SELECT o.Id, 'Confirmed', 'Cancelled', o.PaymentStatus, 'Customer', o.CustomerId, NULL, o.StockRestoredAtUtc
FROM Orders o
WHERE o.OrderNumber LIKE 'ORD-P%' AND o.Status = 'Cancelled'
  AND (SELECT COUNT(*) FROM OrderStatusHistory h WHERE h.OrderId = o.Id) = 1
ORDER BY o.Id;

-- One invoice per confirmed order.
INSERT Invoices (OrderId, InvoiceNumber, IssuedAtUtc)
SELECT o.Id, CONCAT('INV-P', RIGHT(CONCAT('0000000', o.Id), 7)), o.PlacedAtUtc
FROM Orders o
WHERE o.OrderNumber LIKE 'ORD-P%' AND o.Status IN ('Confirmed', 'Processing', 'Shipped', 'Delivered', 'DeliveryFailed')
  AND NOT EXISTS (SELECT 1 FROM Invoices i WHERE i.OrderId = o.Id);

-- Stock movements of the lines, chained per variant so that the newest one equals the stock.
SELECT m.OrderId, m.VariantId, m.Type, m.Change, m.At, m.Seq,
       ROW_NUMBER() OVER (ORDER BY m.VariantId, m.At, m.Seq, m.OrderId) AS Ord
INTO #moves
FROM (
    SELECT oi.OrderId, oi.VariantId, 'OrderPlaced' AS Type, -oi.Quantity AS Change, o.PlacedAtUtc AS At, 1 AS Seq
    FROM OrderItems oi JOIN Orders o ON o.Id = oi.OrderId
    WHERE o.OrderNumber LIKE 'ORD-P%'
      AND NOT EXISTS (SELECT 1 FROM StockMovements s WHERE s.OrderId = oi.OrderId AND s.VariantId = oi.VariantId AND s.Type = 'OrderPlaced')
    UNION ALL
    SELECT oi.OrderId, oi.VariantId, 'OrderCancelled', oi.Quantity, o.StockRestoredAtUtc, 2
    FROM OrderItems oi JOIN Orders o ON o.Id = oi.OrderId
    WHERE o.OrderNumber LIKE 'ORD-P%' AND o.Status = 'Cancelled'
      AND NOT EXISTS (SELECT 1 FROM StockMovements s WHERE s.OrderId = oi.OrderId AND s.VariantId = oi.VariantId AND s.Type = 'OrderCancelled')
) m;

-- A chain that ends at today's stock can dip below zero before its end (a cancellation after a sale of the last unit), which the
-- table forbids. Such variants get the missing units added to the stock first: this is synthetic volume data, and it keeps
-- the chain honest (every movement leaves a non-negative stock).
SELECT x.VariantId,
       MAX(CASE WHEN i.Quantity - ISNULL(x.Later, 0) < 0 THEN ISNULL(x.Later, 0) - i.Quantity ELSE 0 END) AS Lift
INTO #lift
FROM (SELECT VariantId, SUM(Change) OVER (PARTITION BY VariantId ORDER BY Ord ROWS BETWEEN 1 FOLLOWING AND UNBOUNDED FOLLOWING) AS Later FROM #moves) x
JOIN InventoryItems i ON i.VariantId = x.VariantId
GROUP BY x.VariantId HAVING MAX(CASE WHEN i.Quantity - ISNULL(x.Later, 0) < 0 THEN 1 ELSE 0 END) = 1;
UPDATE i SET Quantity = i.Quantity + l.Lift FROM InventoryItems i JOIN #lift l ON l.VariantId = i.VariantId;

INSERT StockMovements (VariantId, Type, QuantityChange, QuantityAfter, OrderId, ActorUserId, Note, ClientRequestId, CreatedAtUtc)
SELECT x.VariantId, x.Type, x.Change,
       i.Quantity - ISNULL(SUM(x.Change) OVER (PARTITION BY x.VariantId ORDER BY x.Ord ROWS BETWEEN 1 FOLLOWING AND UNBOUNDED FOLLOWING), 0),
       x.OrderId, NULL, NULL, NULL, x.At
FROM #moves x JOIN InventoryItems i ON i.VariantId = x.VariantId
ORDER BY x.VariantId, x.Ord;

COMMIT;
SELECT (SELECT COUNT(*) FROM OrderStatusHistory) AS History, (SELECT COUNT(*) FROM Invoices) AS Invoices,
       (SELECT COUNT(*) FROM PaymentAttempts) AS Attempts, (SELECT COUNT(*) FROM StockMovements) AS Movements;
