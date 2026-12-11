# Out of Scope

Deferred by owner decision (DEC-002). None of these may become an implementation requirement without owner approval.

| ID | Deferred feature |
|---|---|
| OOS-01 | Multi-vendor and multi-warehouse support |
| OOS-02 | Dynamic enterprise attribute engines |
| OOS-03 | Advanced inventory and warehouse management |
| OOS-04 | Full returns and refunds management |
| OOS-05 | Advanced promotion engines |
| OOS-06 | Reviews and ratings |
| OOS-07 | Customer support ticketing |
| OOS-08 | Employee management |
| OOS-09 | Dynamic roles and permission editors |
| OOS-10 | Advanced financial analytics |
| OOS-11 | Enterprise audit platforms |
| OOS-12 | Multi-channel notification systems |
| OOS-13 | Advanced configuration engines |
| OOS-14 | Wishlist and product comparison |
| OOS-15 | AI and machine learning features |

## Boundaries

Where an approved requirement sits close to a deferred feature:

| Approved | Stops short of |
|---|---|
| Simple variants | Attribute engines (OOS-02) |
| Stock quantity, adjustments, history | Locations, transfers, purchasing, batches (OOS-03) |
| Flagging a payment as Refund Required and recording that it was handled (proposed, OQ-09) | Refund processing, returns, partial refunds (OOS-04) |
| A Delivery Failed order status (DEC-010) | Return shipments, redelivery scheduling, return approval (OOS-04) |
| One percentage or fixed coupon per order | Stacking, targeting, automatic promotions (OOS-05) |
| Two fixed roles | Permission editors, staff accounts (OOS-08, OOS-09) |
| Dashboard totals and a basic chart | Profit, cohort, or forecasting reports (OOS-10) |
| Essential admin activity log | Audit search, retention, or compliance tooling (OOS-11) |
| One notification channel for order events | SMS, push, preference centers (OOS-12) |

Payment failure recovery and financial consistency are **not** deferred (FR-PAY-06, NFR-06).
