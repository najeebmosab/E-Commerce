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
