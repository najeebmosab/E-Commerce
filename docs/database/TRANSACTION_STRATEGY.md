# Transaction and Concurrency Strategy

This is the authoritative specification of how orders, stock, coupons and payments stay consistent. State definitions are in [STATE_MACHINES.md](../architecture/STATE_MACHINES.md); tables and constraints in [schema.sql](schema.sql). Status: design, not implemented or tested.

## 1. Rules for every write

1. One use case = one database transaction. The handler opens it; nothing else commits.
2. Isolation is `READ COMMITTED`, with the database option `READ_COMMITTED_SNAPSHOT ON`, so readers do not block writers. Correctness never relies on a plain read: it relies on an explicit lock, a conditional update, or a unique constraint.
3. **Lock order**, always: user row → cart → order → inventory rows (ascending `VariantId`) → coupon. Transactions take a subset, never in another order. This prevents the common deadlocks.
4. EF Core's retrying execution strategy re-runs the whole transaction on deadlock (error 1205) or transient failure, at most 3 times. Every transaction body is therefore safe to run again.
5. No network calls, file writes or e-mail sending inside a transaction. E-mail goes to `EmailOutbox`.
6. The database constraints are a second line of defence. A violation that reaches them is mapped to the matching API error, never to a 500.

## 2. Mechanisms

| Mechanism | Where | Protects against |
|---|---|---|
| Conditional update: `UPDATE InventoryItems SET Quantity = Quantity - @n WHERE VariantId = @v AND Quantity >= @n` | Order placement, adjustment | Overselling, negative stock |
| Conditional update on `Coupons.RedeemedCount` | Order placement | Exceeding a usage limit |
| `SELECT … WITH (UPDLOCK, ROWLOCK)` on the order row | Every change to an existing order | Cancel vs ship vs pay vs expire |
| `SELECT … WITH (UPDLOCK, ROWLOCK)` on the cart row | Placement, cart merge | Double submit, double merge |
| `rowversion` sent to the client and checked | Admin edits and order actions | An admin acting on a stale screen |
| Unique constraints | Idempotency key, event id, one applied charge, one refund per charge, one stock movement per order line and type, one e-mail per order event | Any duplicate that slips past the checks above |
| Check constraints | Non-negative stock, usage ≤ limit, legal order/payment combinations, total arithmetic | Programming errors |

Locks and conditional updates are SQL Server specific, so they sit behind three small interfaces implemented in Infrastructure: `IOrderLock`, `IStockWriter`, `ICouponWriter`. They must be tested against real SQL Server.

## 3. Transactions

### T1. Place order

Request carries an `Idempotency-Key` (UUID) and `expectedTotal`.

1. Read the user row with `REPEATABLEREAD` (held to commit); require active. A concurrent deactivation waits or wins; it cannot interleave.
2. Lock the customer's cart row.
3. Look up an order by (`CustomerId`, `IdempotencyKey`). Found with the same request hash → return that order (200), change nothing. Different hash → `422 idempotency_key_reused`.
4. Load cart lines with variants and products. Empty → `cart_empty`. Any product not Published or variant inactive → `cart_item_unavailable`.
5. Compute totals on the server from current prices, settings and coupon. If `expectedTotal` differs → `409 total_changed` with the new quote.
6. For each line in ascending `VariantId`: conditional stock deduction. Collect every line that fails; if any, roll back with `409 out_of_stock` listing them.
7. If a coupon applies, run the conditional redemption. Its `WHERE` repeats active, period, minimum subtotal, limit, and the type and value used in step 5. Zero rows → `409 coupon_unavailable`.
8. Insert: order with snapshots, items, status history, one `OrderPlaced` stock movement per line, coupon redemption. Initial state:

| Case | Status | Payment status |
|---|---|---|
| Total 0 (either method) | Confirmed | Paid (`PaidAtUtc` = now; adds no revenue) |
| Cash on Delivery | Confirmed | Pending |
| Electronic | PendingPayment, deadline = now + 30 min | Pending |

9. If Confirmed: create the invoice, and an outbox row if that notification is enabled.
10. Delete the cart lines. Commit.

A failure anywhere rolls back everything (AC-NFR-06).

### T2. Start a payment attempt

Lock the order. Require: owner, `PendingPayment`, payment `Pending`, deadline not passed. If an attempt with the same `Idempotency-Key` exists, return it. Insert an `Initiated` attempt with a new random `SessionReference` and the order's total.

### T3. Apply a payment notification

Signature and timestamp are verified before the transaction ([SECURITY_ARCHITECTURE.md](../security/SECURITY_ARCHITECTURE.md#payment-notifications)).

1. Find the session's attempt. Unknown → record the notification as `UnknownSession`, commit.
2. Lock the order.
3. `EventId` already recorded → acknowledge, change nothing.
4. Amount or currency differs from the attempt → record `AmountMismatch`, log a security event, change nothing else.
5. **Failed** outcome: if the attempt is `Initiated`, mark it `Failed` (`FailureRecorded`). Otherwise `NoChange`. The order is never touched.
6. **Succeeded** outcome:
   - `ProviderTransactionId` already recorded as succeeded → `NoChange`.
   - If the session's attempt already succeeded with a *different* transaction id, insert a second attempt row for this extra charge. Otherwise mark the session's attempt `Succeeded`.
   - If the order is `PendingPayment` but its deadline has passed, run T5 (expiry) first, inside this transaction.
   - Then apply the first matching row:

| Order state | Effect on the new charge | Order |
|---|---|---|
| PendingPayment | `IsApplied = 1` | → Confirmed, Paid, `PaidAtUtc` = now; invoice; outbox (`Applied`) |
| Payment status Paid | `NeedsRefund = 1` | **Unchanged, stays Paid** (DEC-019) |
| Payment status RefundRequired | `NeedsRefund = 1` | Unchanged |
| Payment status Refunded | `NeedsRefund = 1` | Payment → RefundRequired |
| Cancelled, payment Voided | `NeedsRefund = 1` | Stays Cancelled; payment → RefundRequired. Stock is not taken again |

7. Record the notification with its result. Whenever the order status, payment status or a refund flag changed, write a status-history row and an audit entry with actor `System` (BR-LOG-01). Commit.

### T4. Cancel an order (customer or admin)

1. Lock the order. Customer: must own it.
2. Already `Cancelled` → return it unchanged (a second cancel does nothing, even from a stale screen). Otherwise, for an Admin, `rowVersion` must match.
3. Status must be `PendingPayment`, `Confirmed` or `Processing`, else `409 invalid_transition`.
4. For each line in ascending `VariantId`: add the quantity back and insert an `OrderCancelled` movement. The unique index makes a second restoration impossible.
5. Release the coupon: `UPDATE CouponRedemptions SET ReleasedAtUtc = @now WHERE OrderId = @id AND ReleasedAtUtc IS NULL`; only if one row changed, decrement `RedeemedCount`.
6. Payment status: `Pending` → `Voided`; `Paid` with total > 0 → `RefundRequired` and flag the applied charge; `Paid` with total 0 → `Voided`.
7. Set `StockRestoredAtUtc`, cancel the invoice if any, write history, outbox, and an audit entry (admin). Commit.

### T5. Expire an unpaid order

A background service looks every 60 seconds for `PendingPayment` orders past their deadline (up to 50), and handles **each in its own transaction**: lock, re-check status and deadline, then apply T4 steps 4–7 with actor `System`. If a payment or cancellation got there first, the re-check finds nothing to do. Several application instances may run this safely.

The deadline is judged by server time, so an order can be treated as expired up to a minute before the sweep sees it.

### T6. Admin status change (Processing, Shipped, Delivered, DeliveryFailed)

Lock the order, check `rowVersion`, validate the transition, then:

- **Delivered:** a Cash on Delivery payment `Pending` → `Paid`, `PaidAtUtc` = now (the recorded cash collection, DEC-049).
- **DeliveryFailed** (reason required, OQ-16): payment `Pending` → `Voided`; `Paid` with total > 0 → `RefundRequired`, applied charge flagged; `Paid` with total 0 → `Voided`. **No stock change. Coupon use stays counted.** The invoice is left as issued.

Write history, audit and, for Shipped and Delivered, the outbox row.

### T7. Manual stock adjustment

If `ClientRequestId` was already used, return that movement when the variant, change and note are the same, and `422 idempotency_key_reused` when any of them differs. Otherwise run the conditional update `Quantity = Quantity + @delta WHERE VariantId = @v AND Quantity + @delta >= 0`; zero rows → `409 insufficient_stock`. Insert the `Adjustment` movement (note required) and an audit entry. After a delivery failure, this is how an admin puts goods back, if they came back.

### T8. Record a refund

Lock the order. The charge must belong to it and have `NeedsRefund`; a charge already refunded returns the existing record. Insert the refund for the full charge amount. "A refund is owed" means *any* charge with `NeedsRefund` and no refund row; that is what the dashboard counts, so an extra charge on a Paid order is visible too (AC-PAY-10). If the order is `RefundRequired` and no flagged charge is left without a refund → `Refunded`. History and audit. No money moves.

### T9. Merge a guest cart

Lock (or create) the cart. If `LastMergeKey` equals the request key → return the cart. Add quantities per variant, cap at available stock, drop unavailable variants, report each adjustment, set `LastMergeKey`.

### T10. Deactivate a customer

Set `IsActive = 0`, change the security stamp, revoke all sessions, audit. Existing orders continue: pending ones expire normally, and payment notifications are still processed.

## 4. Race outcomes

| Race | Outcome |
|---|---|
| Ten checkouts for the last item | One conditional update succeeds; nine get `out_of_stock` (AC-INV-05). |
| Double-click on "Place order" | Second request waits on the cart lock, finds the key, returns the same order. |
| Last coupon use claimed twice | One redemption succeeds; the other gets `coupon_unavailable`. |
| Cancel vs ship | Whoever locks first wins; the other fails the transition check or `rowVersion`. |
| Payment success vs customer cancel | Success first: Confirmed/Paid, then cancel → RefundRequired. Cancel first: charge flagged, RefundRequired. |
| Payment success vs expiry sweep | Same: serialized on the order lock; the deadline decides. |
| Same notification delivered twice at once | Serialized on the order lock; the second sees the `EventId`. |
| Admin adjustment vs sale | Both are single conditional updates; neither overwrites the other. |
| Two admins refund the same charge | One insert succeeds; the other receives the existing record. |
| Deactivation vs order placement | Serialized on the user row. |
