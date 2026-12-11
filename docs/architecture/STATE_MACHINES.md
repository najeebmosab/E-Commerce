# State Machines

The authoritative states and transitions. How each transition is made safe is in [TRANSACTION_STRATEGY.md](../database/TRANSACTION_STRATEGY.md).

## Order status (DEC-010, BR-ORD-02)

```mermaid
stateDiagram-v2
    [*] --> Confirmed: placed, Cash on Delivery or zero total
    [*] --> PendingPayment: placed, electronic
    PendingPayment --> Confirmed: verified payment success
    PendingPayment --> Cancelled: customer, admin or 30 min expiry
    Confirmed --> Processing: admin
    Confirmed --> Cancelled: customer or admin
    Processing --> Shipped: admin
    Processing --> Cancelled: customer or admin
    Shipped --> Delivered: admin
    Shipped --> DeliveryFailed: admin, with reason
    Delivered --> [*]
    DeliveryFailed --> [*]
    Cancelled --> [*]
```

Every other transition is rejected with `invalid_transition`.

## Order payment status (BR-PAY-01)

```mermaid
stateDiagram-v2
    [*] --> Pending: placed with a total above 0
    [*] --> Paid: placed with total 0
    Pending --> Paid: payment applied, or COD delivered
    Pending --> Voided: cancelled or delivery failed
    Paid --> Voided: zero total order cancelled or delivery failed
    Paid --> RefundRequired: paid order cancelled or delivery failed
    Voided --> RefundRequired: late successful charge
    RefundRequired --> Refunded: all flagged charges refunded
    Refunded --> RefundRequired: yet another late charge
```

A **Paid order stays Paid** when an extra charge arrives (DEC-019). The extra charge is flagged on its own attempt.

## Every legal combination

| Order status | Payment status | When |
|---|---|---|
| PendingPayment | Pending | Electronic, awaiting payment |
| Confirmed, Processing, Shipped | Pending | Cash on Delivery |
| Confirmed, Processing, Shipped | Paid | Electronic paid, or zero total |
| Delivered | Paid | Always |
| Cancelled | Voided | Nothing was received, or total 0 |
| Cancelled | RefundRequired / Refunded | Money was received (before cancelling, or late) |
| DeliveryFailed | Voided | Cash on Delivery, or total 0 |
| DeliveryFailed | RefundRequired / Refunded | Electronic paid |

The database rejects any other pair (`CK_Orders_StatusCombination`).

## Effects of ending an order

| | Cancelled (from PendingPayment, Confirmed, Processing) | DeliveryFailed (from Shipped) |
|---|---|---|
| Stock | Restored once | **Not restored**; admin adjusts if goods return |
| Coupon use | Released | **Stays counted** |
| Payment Pending | Voided | Voided |
| Payment Paid, total > 0 | RefundRequired | RefundRequired |
| Payment Paid, total 0 | Voided | Voided |
| Invoice | Marked cancelled | Unchanged |
| E-mail | "Cancelled" | None (not an approved event) |

## Payment attempt

```mermaid
stateDiagram-v2
    [*] --> Initiated: customer starts payment
    Initiated --> Succeeded: verified notification
    Initiated --> Failed: verified notification
    Failed --> Succeeded: later success for the same session
    Succeeded --> [*]
```

`Succeeded` is final: a later failure notification changes nothing. An attempt with no answer stays `Initiated`. Flags on a succeeded attempt: `IsApplied` (it paid the order; at most one per order), `NeedsRefund`, and whether a `Refunds` row exists.

## Product status

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Published: publish requirements met
    Published --> Draft: unpublish
    Published --> Archived: archive
    Draft --> Archived: archive
    Archived --> Draft: restore
```

Only Published products are visible or purchasable.

## Account

```mermaid
stateDiagram-v2
    [*] --> Active: register or bootstrap
    Active --> Deactivated: admin, all sessions revoked
    Deactivated --> Active: admin, must sign in again
```

## Refresh token

Unconsumed → Consumed (rotated). Presenting a consumed token again: within 10 seconds → `refresh_superseded`, nothing issued; later → the whole session is revoked.

## E-mail outbox

Pending → Sent, or Pending → (3 retries) → Failed.
