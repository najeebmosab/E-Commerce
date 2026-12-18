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

## Step 5: front end and administration (2026-12-18)

| Batch | Result |
|---|---|
| Frontend unit: checkout page (8, including idempotency key, total changed, coupon reasons, out of stock), customer guard (3), pay page (4), admin order page (3), coupon dialog days (2), admin layout (3) | green |
| Browser `checkout.spec.ts` (7: guest sign-in then checkout, Admin refused, COD order with invoice and cancel, electronic failure then success, interrupted payment, coupon from administration, `.eml` written; total-changed, out-of-stock and coupon-refused handling are in the unit spec), `admin-orders.spec.ts` (4: moves, cancel, DeliveryFailed, refund-required and record refund) | green after fixing D7-02 |

## Step 6: local e-mail (2026-12-18)

| Batch | Result |
|---|---|
| `OrderEmailTests` (7: each step written once, cancellation once however often asked, Arabic and Hebrew text, no payment data or secret in the electronic mail, a store setting that is off writes nothing, retry and give-up after five tries) | 7 passed |
| Browser: an order writes an `.eml` file with the order link and no payment data | passed |

## Step 7: final verification (2026-12-18, final revision: see the last line of this report)

Run one heavy workload at a time, one browser worker.

| Check | Result |
|---|---|
| Backend, whole solution: unit 42 + integration 357 | **399 passed, 0 failed, 0 skipped** |
| Frontend unit (35 files) | **227 passed, 0 failed** |
| Frontend lint | clean |
| Production build (`ng build`) | no warnings, initial total 417 kB (104 kB transferred) |
| Browser, production build (`playwright.production.config.ts`) | 7 passed |
| Browser, full development suite (403 tests in 30 files, one worker, in batches) | batch 1 (19 older specs): 318 passed, 4 failed (the `shells` link lists, expected change D7-07), re-run after the update: 17 passed. Batch 2 (`checkout`, `cart`, `admin-orders`, `orders-languages`, `shells`): 45 passed, 2 failed (Hebrew coupon buttons: accessible name did not contain the visible word; fixed), re-run of the 6 administration tests: 6 passed. `orders-languages` (12) also passed in full once before. Screenshot generators run only with `SHOTS=1` (below). |
| New browser tests | `orders-languages.spec.ts`: 12 (checkout, payment, orders, order, cancel dialog, invoice, administration orders, refund dialog, coupons, coupon dialog) in en, ar, he x light, dark: no horizontal overflow at 320, 390, 768 and 1440 px, correct direction and stylesheet, no automatically detectable WCAG 2.0/2.1 A and AA violations. Not a conformance claim; screen readers are not tested. |
| Concurrency and payment tests repeated 20 times (25 tests per round: 10 requests one key, 10 buyers one unit, opposite-order lines, last coupon use, cancel racing cancel, two administrators, the payment scenario and notification-security suites) | 19 rounds all green; 1 round failed once on a test that sat on the 300 s replay edge (D7-06, a test timing defect, not the product). Test fixed; that test then ran 30 more times without failure. The other 24 tests passed in all 20 rounds. |
| Idempotency, oversell, zero-total order, COD Delivered then Paid, late success, duplicate and replayed notification, cancellation and expiry exactly once, customer ownership, Admin purchase refusal | covered by the named backend tests (all in the 399) and, for the guest checkout, Admin refusal, retry, total changed, out of stock and refund, by the browser tests |
| Rate limits of place order, payment attempt, simulate and webhook | `OrderAndPaymentRateLimitTests` (4) |
| Database reconciliation (`tools/reconciliation/reconcile-orders.sql`, 24 read-only rules) | over the whole integration suite's data (99 orders, 26 attempts, 25 redemptions, 382 stock movements, 1 refund): 22 of 24 rules 0 violations. Two rules show rows, both caused by tests that write the numbers directly to set up a case: R2 (2 variants: `SetStockAsync` sets stock to 2 without a movement) and R5 (3 coupons with counters 4, 2, 1: `SetRedeemedAsync` sets the counter without redemptions). Both are listed by the diagnostic output with the variant and code; no row comes from a real order flow. Also run on the browser-test database (6 orders): all 24 rules 0. Set `ECOMMERCE_TEST_RECONCILE=<file>` to get this output from a test run. |
| Secret | no occurrence of the gateway secret in the working tree or in the last 50 commits (searched by value, not printed) |
| Screenshots | `docs/reports/stage-07/screenshots/` (17 pictures: checkout, payment simulator, order, invoice in en light desktop, ar dark phone, he light phone; administration orders, order with refund required, coupons, coupon dialog, orders on a phone). Taken from the real stack with `SHOTS=1`; none edited. |

## Not verified

- Real devices, browsers other than Chromium, screen readers, native Arabic and Hebrew review (deferred, as before).
- Response times of the Stage 07 endpoints.
- A real mail server or payment provider (there is none by design).
- The 20x repetition was run on the backend concurrency tests; the browser tests were run once per batch above.

Final revision of the code that was tested: `8655129` (the last commit only changed a code comment and documents after the runs above, apart from the files listed in the same commit: i18n wording, Hebrew coupon labels, the test database diagnostic and screenshots, all covered by the re-runs recorded here).
