# Stage 07 Test Report (checkpoint log)

Results are recorded as each batch finishes; nothing here is estimated. Memory-safe workflow: one heavy workload at a time, one Playwright worker, a green batch is not repeated unless the code it covers changed.

## Step 1: quote and coupons (2026-12-18)

| Batch | Result |
|---|---|
| Backend unit (`ECommerce.UnitTests`), new `OrderMoneyTests`, `CouponRulesTests` | green |
| Integration `CheckoutQuoteTests` (12), `CheckoutQuoteSettingsTests` (2, own database), `CouponAdminTests` (7) | green |
| Whole backend solution (`dotnet test ECommerce.sln`) after the `CartPricer` refactor | 323 passed, 0 failed |

Schema question from the plan: `PaymentAttempts.ProviderTransactionId` has a unique filtered index (`UX_PaymentAttempts_ProviderTransaction`), so no migration is needed for it.

## Step 2 backend: order placement, COD, my orders (2026-12-18)

| Batch | Result |
|---|---|
| `OrderPlacementTests` (19: snapshot, invoice, idempotency x10 parallel, oversell 10 buyers/1 unit, mixed lines, deadlock-free opposite order, total_changed, ownership, coupon last use, fault injection after stock and after coupon), `MyOrdersTests` (3), `ZeroTotalOrderTests` (2) | 26 passed |
| Whole backend solution | 349 passed, 0 failed |

Concurrency tests ran once here; the 20x repetition is part of the final verification (step 7).

## Step 3 backend: order lifecycle (2026-12-18)

| Batch | Result |
|---|---|
| `OrderCancelTests` (4: customer cancel gives stock and coupon back once, allowed/refused states, ownership/Admin refusal, 20 rounds of customer x2 + admin + expiry sweep racing on one order), `AdminOrderTests` (8: full path with COD Paid on Delivered, every refused transition, stale rowVersion, two admins one winner, DeliveryFailed reason/voids/keeps stock and coupon, admin cancel, list filters/paging/authorization, admin invoice), `OrderExpiryTests` (3: 29/31 minute boundary, non-pending untouched, one failure does not stop others) | all green |

Defect found and fixed by these tests: the order lock was taken through the `OrderNumber` index, so a writer that locked by id was not kept out (`concurrency_conflict` on a legitimate race). The lock is now always taken on the primary key.
Test-isolation fixes (no assertion weakened): the expiry sweep can be limited to a harness's own customers because tests share one database; `CartTests.A_guest_cart...` uses its own database because it counts all carts.

## Step 4 backend: sandbox electronic payment (2026-12-18)

| Batch | Result |
|---|---|
| `PaymentStartTests` (3), `PaymentScenarioTests` (9: success, failure then retry, delayed success, timeout then expiry, duplicate notification, duplicate charge flagged for refund, success after cancellation -> RefundRequired -> admin records refund (repeat is a no-op), success after the window, ownership/disabled simulator), `PaymentNotificationSecurityTests` (10: external signed notification, wrong/missing/tampered signature, replay window +-301 s/299 s, captured replay, same transaction under new event, amount/currency mismatch, unknown session, failure after success, malformed/oversized/unknown-field bodies, secret never in responses or logs), `ConfigurationTests` secret validation | all green |
| Whole backend: unit 42, integration 346 | 388 passed, 0 failed |

The gateway secret is a random value stored in .NET user secrets for the Api project; tests use their own throwaway secret per host. It is not in any tracked file (checked with `git grep`).
