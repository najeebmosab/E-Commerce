# Critical Business Workflows

Seventeen workflows. States: [STATE_MACHINES.md](STATE_MACHINES.md). Transaction steps (T1–T10): [TRANSACTION_STRATEGY.md](../database/TRANSACTION_STRATEGY.md). Authentication detail: [AUTHENTICATION_FLOWS.md](../security/AUTHENTICATION_FLOWS.md). Test IDs are acceptance criteria, plus `T-*` tests defined in [TEST_STRATEGY.md](../testing/TEST_STRATEGY.md#additional-tests-from-the-architecture).

## WF-01 Registration and sign-in

| | |
|---|---|
| Preconditions | Not signed in |
| Actors | Guest |
| States | Account → Active; new session |
| Transaction | User, role and first session are created together |
| Failures | Duplicate e-mail (register); wrong password or locked → same answer; deactivated → told only after a correct password; rate limit |
| Recovery | Password reset; lockout ends after 15 minutes |
| Idempotency | Unique e-mail: a repeated registration fails harmlessly |
| Integrity | Role is always Customer; the request cannot set it |
| Tests | AC-USR-01, AC-USR-05, T-AUTH-01 |

## WF-02 Session restoration and refresh

```mermaid
sequenceDiagram
    participant A as App (tab)
    participant API
    participant DB
    A->>API: POST /auth/refresh (cookie, X-CSRF)
    API->>DB: find token hash, session, user
    alt valid and unconsumed
        API->>DB: consume it, insert successor
        API-->>A: new access token + new cookie
    else consumed under 10 s ago
        API-->>A: 409 refresh_superseded
        A->>API: retry once
    else consumed earlier
        API->>DB: revoke session
        API-->>A: 401 session_expired
    else expired, revoked or user inactive
        API-->>A: 401 session_expired
    end
```

| | |
|---|---|
| Preconditions | A refresh cookie may exist |
| Actors | Any browser |
| Transaction | Consume and issue in one transaction |
| Failures | As in the diagram; network failure keeps the old state and retries |
| Recovery | On 401 the app becomes "guest" and asks to sign in, keeping the current URL |
| Idempotency | One refresh at a time per browser; the 10-second window covers a lost race |
| Integrity | At most one unconsumed token per session |
| Tests | T-AUTH-02, T-AUTH-03, T-AUTH-04 |

## WF-03 Guest cart merge after sign-in

| | |
|---|---|
| Preconditions | Browser holds guest lines; a Customer has just signed in |
| Actors | Customer |
| Transaction | T9 |
| States | Server cart = union; browser cart cleared **only after** success |
| Failures | Variant gone → removed, reported; quantity above stock → capped, reported |
| Recovery | If the response is lost, the retry uses the same `mergeKey` and adds nothing |
| Idempotency | `mergeKey` |
| Integrity | One line per variant; quantity ≤ stock |
| Tests | AC-CART-03 |

## WF-04 Product publishing

| | |
|---|---|
| Preconditions | Draft product |
| Actors | Admin |
| States | Draft → Published |
| Transaction | Single update with `rowVersion`; audit entry |
| Failures | Missing English name, category, image or active priced variant → `publish_requirements_not_met`; stale `rowVersion` |
| Recovery | Fix and publish again |
| Idempotency | Publishing a published product changes nothing |
| Integrity | A published product always meets the requirements: edits that would break them are refused |
| Tests | AC-CAT-01, AC-CAT-09, T-CAT-01 |

## WF-05 Inventory adjustment

| | |
|---|---|
| Preconditions | Variant exists |
| Actors | Admin |
| Transaction | T7 |
| States | Quantity changes; one movement |
| Failures | Would go negative → `insufficient_stock`; no note → validation error |
| Recovery | Correct with another adjustment; history is never edited |
| Idempotency | `clientRequestId` |
| Integrity | Quantity ≥ 0; movement `QuantityAfter` equals the stored quantity |
| Tests | AC-INV-02, AC-INV-03, T-INV-01 |

## WF-06 Checkout with Cash on Delivery

```mermaid
sequenceDiagram
    participant C as Customer
    participant API
    participant DB
    C->>API: POST /checkout/quote
    API-->>C: totals
    C->>API: POST /orders (Idempotency-Key, expectedTotal, CashOnDelivery)
    API->>DB: T1: lock cart, deduct stock, redeem coupon, create order, invoice, outbox
    API-->>C: 201 Confirmed / Pending
```

| | |
|---|---|
| Preconditions | Active Customer, non-empty cart, own address |
| Actors | Customer |
| States | New → Confirmed, payment Pending. Later Delivered → Paid |
| Transaction | T1, all or nothing |
| Failures | `out_of_stock`, `total_changed`, `coupon_unavailable`, `cart_item_unavailable` — nothing is created |
| Recovery | The page shows what changed; the customer confirms the new state |
| Idempotency | Idempotency key |
| Integrity | Order, stock, coupon, invoice and e-mail row commit together |
| Tests | AC-PAY-01, AC-CHK-02, AC-CHK-04, AC-CHK-05, AC-CHK-06, AC-NFR-06 |

## WF-07 Checkout with simulated electronic payment

```mermaid
sequenceDiagram
    participant C as Customer
    participant API
    participant GW as Simulator
    participant DB
    C->>API: POST /orders (Electronic)
    API->>DB: T1: order PendingPayment, stock deducted, 30 min deadline
    C->>API: POST /orders/{n}/payment-attempts
    API->>DB: T2: attempt Initiated
    C->>API: POST /sim-gateway/sessions/{ref}/complete (success)
    API->>GW: play scenario
    GW->>API: POST /payments/notifications (signed)
    API->>API: verify signature and timestamp
    API->>DB: T3: attempt Succeeded and applied, order Confirmed, Paid, invoice, outbox
    C->>API: GET /orders/{n} (polls)
    API-->>C: Confirmed / Paid
```

| | |
|---|---|
| Preconditions | As WF-06 |
| Actors | Customer; gateway (system) |
| States | New → PendingPayment/Pending → Confirmed/Paid |
| Transaction | T1, T2, T3 separately |
| Failures | Bad signature or amount → order unchanged |
| Recovery | Retry payment until the deadline |
| Idempotency | Order key, attempt key, notification `eventId` |
| Integrity | The browser never reports the result |
| Tests | AC-PAY-02, AC-PAY-05, T-PAY-01 |

## WF-08 Zero-total checkout

| | |
|---|---|
| Preconditions | Coupon covers the subtotal and delivery is 0 |
| Actors | Customer |
| States | New → Confirmed, **Paid**, whatever method was chosen; no attempt (DEC-020) |
| Transaction | T1 |
| Failures | A client claiming 0 for a non-zero cart gets `total_changed` |
| Recovery | Cancelling later → Voided, coupon released, stock restored |
| Idempotency | Idempotency key |
| Integrity | Server computes the total; one invoice showing 0.00 |
| Tests | AC-PRC-06 |

## WF-09 Failed payment

| | |
|---|---|
| Preconditions | PendingPayment order |
| Actors | Gateway; then Customer |
| States | Attempt → Failed; order stays PendingPayment/Pending |
| Transaction | T3 |
| Failures | — |
| Recovery | "Try again" creates a new attempt, until the deadline |
| Idempotency | `eventId`; a repeat changes nothing |
| Integrity | A failure never changes a Paid order |
| Tests | AC-PAY-06, AC-PAY-09 |

## WF-10 Expired payment

| | |
|---|---|
| Preconditions | PendingPayment past its deadline |
| Actors | System |
| States | → Cancelled/Voided; stock restored; coupon released |
| Transaction | T5, one per order |
| Failures | A crash mid-way rolls back; the next sweep retries |
| Recovery | The customer can order again |
| Idempotency | Status re-checked under lock; unique stock movement |
| Integrity | Restored exactly once |
| Tests | AC-PAY-07, T-ORD-02 |

## WF-11 Late successful payment

```mermaid
sequenceDiagram
    participant J as Expiry job
    participant GW as Gateway
    participant API
    participant DB
    J->>DB: cancel order, restore stock, release coupon
    GW->>API: success (delayed)
    API->>DB: T3: attempt Succeeded, NeedsRefund, payment RefundRequired
    Note over DB: order stays Cancelled, stock unchanged
```

| | |
|---|---|
| Preconditions | Order Cancelled (or deadline passed) |
| Actors | Gateway; then Admin |
| States | Payment → RefundRequired |
| Transaction | T3 |
| Failures | — |
| Recovery | Dashboard alert (any flagged, unrefunded charge) → admin records the refund (WF-16) |
| Idempotency | `eventId`, transaction id |
| Integrity | The order is never reopened |
| Tests | AC-PAY-08, T-PAY-02 |

## WF-12 Duplicate payment notification

| Case | Result |
|---|---|
| Same notification again (same `eventId`) | Acknowledged, nothing changes |
| New notification, same transaction id | `NoChange` |
| New transaction id, order already paid (second charge) | New attempt row flagged `NeedsRefund`; order **stays Paid**; sales and stock unchanged; Admin sees it |
| Failure after success | Order stays Paid |

Actors: gateway. Transaction: T3. Tests: AC-PAY-04, AC-PAY-10.

## WF-13 Concurrent checkout for the last item

```mermaid
sequenceDiagram
    participant A as Customer A
    participant B as Customer B
    participant DB
    A->>DB: UPDATE stock SET qty = qty-1 WHERE qty >= 1
    B->>DB: same statement (waits on the row)
    DB-->>A: 1 row, commit
    DB-->>B: 0 rows
    B->>B: roll back, 409 out_of_stock
```

Preconditions: stock 1. Actors: two Customers. Failure: the loser has no order, no coupon use, cart intact. Recovery: the cart shows the item as unavailable. Tests: AC-INV-05, AC-INV-06.

## WF-14 Order cancellation

| | |
|---|---|
| Preconditions | PendingPayment, Confirmed or Processing |
| Actors | Owning Customer, or Admin |
| States | See [effects](STATE_MACHINES.md#effects-of-ending-an-order) |
| Transaction | T4 |
| Failures | Shipped or later → `invalid_transition`; someone else's order → 404 |
| Recovery | — (final) |
| Idempotency | Second cancel returns the order unchanged |
| Integrity | Stock restored once, coupon released once |
| Tests | AC-ORD-03, AC-ORD-04, T-ORD-01 |

## WF-15 Delivery failure

| | |
|---|---|
| Preconditions | Shipped |
| Actors | Admin |
| States | → DeliveryFailed; payment Voided or RefundRequired |
| Transaction | T6; reason stored in history and audit |
| Failures | Not Shipped → `invalid_transition` |
| Recovery | If goods return, an explicit adjustment (WF-05) with a note naming the order |
| Idempotency | `rowVersion` |
| Integrity | Stock and coupon untouched |
| Tests | AC-ORD-07, T-ORD-03 |

## WF-16 Simulated refund recording

| | |
|---|---|
| Preconditions | A charge flagged `NeedsRefund` without a refund |
| Actors | Admin |
| States | Refund row; order payment → Refunded when none remain (a Paid order with a duplicate charge stays Paid) |
| Transaction | T8 |
| Failures | Unflagged charge → `refund_not_applicable` |
| Recovery | The record is permanent; there is no undo |
| Idempotency | Unique per charge |
| Integrity | Full charge amount; no money moves |
| Reporting | Counted on the Asia/Jerusalem day it is recorded; the collection day is not changed (DEC-056) |
| Tests | T-PAY-03 |

## WF-17 Customer account deactivation

```mermaid
sequenceDiagram
    participant Ad as Admin
    participant API
    participant DB
    participant C as Customer's browser
    Ad->>API: deactivate
    API->>DB: T10: inactive, revoke all sessions
    C->>API: next request (token still unexpired)
    API->>DB: session revoked?
    API-->>C: 401 session_expired
    C->>API: refresh
    API-->>C: 401 session_expired
```

| | |
|---|---|
| Preconditions | Active Customer |
| Actors | Admin |
| States | Active → Deactivated |
| Transaction | T10 |
| Failures | Target is an Admin → 404 |
| Recovery | Reactivate; the customer signs in again |
| Idempotency | Repeating changes nothing |
| Integrity | No order can be placed after the commit |
| Tests | AC-USR-04, AC-USR-07 |
