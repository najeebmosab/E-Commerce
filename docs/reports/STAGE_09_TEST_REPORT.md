# Stage 09 Test Report

Stage 09 (integration, hardening, cleanup, documentation, portfolio readiness) is **implemented and awaiting owner review**. It is **not closed**. Figures below are from 2026-12-19 on the development laptop (i5-8250U, 8 GB, Windows 11), one heavy workload at a time.

## The frozen revision

| | |
|---|---|
| Application code revision **R** | `a5e2883` (the last change to `backend/src` or `frontend/src`) |
| Later commits | Tests, tools, configuration and documents only. `git diff --stat a5e2883 HEAD -- backend/src frontend/src` is empty |
| Stage 08 closing revision | `d8a7b45` |

Everything in this report ran on R, or on a later commit that did not touch application code. Two runs predate the last application change and were repeated where it mattered; they are marked.

## Totals

| Suite | Result |
|---|---|
| .NET unit and integration tests (`dotnet test --solution ECommerce.sln`, Debug, coverage on) | **463 of 463 pass** (0 failed, 0 skipped). Release build: 0 warnings, 0 errors |
| Frontend unit tests (Vitest, 40 files) | **247 of 247 pass** |
| Frontend lint | Passes |
| Frontend production build | Succeeds; initial bundle 417.18 kB raw, **103.84 kB transferred** (target 300 kB) |
| Production-build checks (`playwright.production.config.ts`) | **7 of 7 pass** (run twice, also after the stylesheet fix) |
| Chromium end-to-end | **399 pass, 15 opt-in skipped, 1 test defect fixed** (table below) |
| Firefox smoke (60 tests) | **59 of 60 pass**; one flaky test, see below |
| WebKit smoke (60 tests) | Public pages pass; sessions and administration **not verifiable here**, see below |
| Dependency audits | See the security review report |

Stage 08 closed at 458 .NET tests; Stage 09 added five (one failed-delivery refund test, two write-endpoint fuzz tests, two runtime-privilege tests).

### Chromium end-to-end

| Run | Tests | Result |
|---|---|---|
| Full run, app code before the stylesheet fix | 362 | 359 pass, **3 fail**: the administration reflow test in English, Arabic and Hebrew (defect D9-02, fixed) |
| After the fix: accessibility, responsive, shells, admin-stage08, reflow | 98 | 98 pass |
| New markup-injection test (SEC-19) | 1 | Passes |
| **Full run on the final application revision** (one worker, 27.5 min) | 415 (399 passed, 15 opt-in skipped, 1 failed) | **399 pass.** The one failure was my new markup test checking for the order e-mail once, while the e-mail is written by a background sender: a test defect (the existing checkout test polls for the same file). Changed to poll; the test then passes (1 of 1). The same test had passed when run alone earlier. The cause is inferred from the code and the pass on rerun, not from a trace of the failing run |

## Tests added in Stage 09

| Test | What it covers | Found |
|---|---|---|
| `WriteEndpointFuzzTests` (2) | Every write route (POST, PUT, PATCH, DELETE, found from the endpoint table) with about 20 hostile bodies and five id shapes, as anonymous, customer and administrator: nothing may answer 5xx. A second test uses a real product for options, variants and status | **Defect D9-01**: `PUT admin/products/{id}/options` with `[null]` answered 500. Fixed |
| `RuntimePrivilegeTests` (2) | SEC-23, in a throwaway database: a restricted database user cannot alter, create, drop or truncate, cannot update or delete the four append-only tables, and the whole order, payment, refund, failed-delivery, cancel and activity-log flow still works under that user | No defect |
| `A_failed_delivery_of_a_paid_order_flags_the_charge_for_refund_which_is_recorded_once` | The Paid → refund-required branch of `FailDeliveryAsync`, found untested by coverage | No defect |
| `xss.spec.ts` (e2e) | SEC-19: markup in product, category, customer and address names shows as text in the storefront, cart, checkout, order, invoice and administration; the `.eml` is `text/plain` | No defect |
| `reflow.spec.ts` (changed) | The administration reflow check now runs with a four-digit sales total, which is what exposed D9-02. Verified to fail without the fix and pass with it | **Defect D9-02**, fixed |
| `playwright.browsers.config.ts`, `screenshots-readme.spec.ts` | Firefox and WebKit smoke projects; README screenshots (skipped unless `SHOTS=1`) | |

## Coverage (DV-03, measured)

`coverlet.MTP` and Vitest's v8 provider were already installed; no package was added and no test was written only to raise a percentage.

| Area | Line % | Branch % | Floor | |
|---|---|---|---|---|
| Domain | 96.7 | 94.6 | 90 | Met |
| Application | 99.3 | 100 | 80 | Met |
| Infrastructure | 97.4 | 84.8 | none | |
| Api | 88.8 | 75.6 | none | |
| Frontend `core` (statements) | 87.5 | | 70 | Met |
| Frontend `shared` | 95.7 | | 70 | Met |
| Frontend features / other | 74.2 / 91.5 | | none | |
| Frontend overall lines | 81.58 | | | |

Measured over the whole integration run. The unit tests alone cover little by design: the rules are exercised through the real database.

Remaining gaps are defensive: the unique-key race catches in `OrderService.PlaceAsync` and `PaymentNotificationService.ApplyAsync` (they need a real race), some hosted services, `Program.Main`, and the two demo-catalog repair tools. Thin frontend API services (`core/catalog` about 46 %, `core/account` about 60 %) are exercised by the browser tests instead. No exception to the floors is requested.

## Browsers (DV-05, partly done)

Only the existing Playwright browsers were used; nothing was installed.

| Browser | Result | Notes |
|---|---|---|
| Chromium | Full suite | See above |
| Firefox | 59 of 60 | The 19 first failures were test wording: Firefox reports a cancelled request as `NS_BINDING_ABORTED` and WebKit as `Load request cancelled`; the harness filter accepted only Chromium's text. Fixed in `support.ts`. **One remaining flake:** `checkout.spec.ts` "electronic payment: a failure, a new attempt, then success" stayed on "Waiting for the payment result…" in 2 of 3 repeats on one run and passed 3 of 3 on another, with the payment notification answered immediately in the logs. Cause not established; it is a test of timing across the simulator, not a failure of a rule |
| WebKit over `http://localhost` | About 30 session-dependent tests fail | WebKit refuses a `Secure` cookie set from plain `http://localhost`; Chromium and Firefox accept it. Shown with a standalone probe. This is an environment limit of the test setup, not an application defect: the real site is HTTPS |
| WebKit over HTTPS (`E2E_WEB_HTTPS=1`, dev server `--ssl`) | 40 of 60 | Most remaining failures are lazy-loaded chunks failing with "Importing a module script failed" on the dev server's self-signed certificate (administration pages), and the 320 px checkout |
| WebKit observation | `storefront.spec.ts:94` expects the product image `currentSrc` to contain `?w=480`; WebKit chose the base address without `?w=` | Different `srcset` selection; not investigated. The product-list test that expects `?w=320` passes |

**Conclusion:** public pages work in all three engines. Session, checkout and administration flows are verified in Chromium and Firefox only. WebKit over a trusted HTTPS certificate, and a real Safari, remain open (DV-05, recorded in `KNOWN_ISSUES.md`).

## Language, theme, direction, accessibility, responsive

These are part of the Chromium suite and ran in the full run: three languages (English, Arabic, Hebrew) by two themes by both directions on the shells, catalog, cart, checkout, account and administration pages; axe checks on every page group; reflow at 320 px with 200 % text; keyboard-only paths. No axe violation outside the recorded exceptions. Real devices, a native review of Arabic and Hebrew, and a real screen reader are deferred by the owner's decision (DV-01, DV-02, DV-04) and do not block the stage.

## Cross-stage journeys J1 to J10

Existing tests were mapped; no journey needed a new feature. Test names are the actual names in the repository.

| Journey | Covered by | Status |
|---|---|---|
| J1 guest browses, searches, filters, adds, registers, cart merges, language switched | `journey-catalog`, `cart` ("signing in merges the guest cart once", "a merge whose answer is lost…", "survives a reload"), `cart-languages`, `catalog-languages`, `translations` | Covered |
| J2 address, coupon, cash on delivery, order, invoice, stock, coupon count, `.eml` | `checkout` ("a customer pays on delivery, sees the order, the invoice…", "a coupon made in administration is applied…", "…writes a local .eml message with no payment data"); `OrderPlacementTests`, `OrderEmailTests` | Covered |
| J3 sandbox payment (signed notification), administrator sees paid order and fulfils, customer sees the state | `checkout` electronic payment tests, `admin-orders` ("moves an order along and cannot skip a step"), `PaymentTests` ("A_successful_payment_confirms_the_order_once…") | Covered |
| J4 cancel: stock and coupon come back, refund flag only where paid | `OrderLifecycleTests` ("…everything it took comes back once", "Cancelling_and_cancelling_at_once_gives_the_stock_back_exactly_once"), `admin-orders` ("administration cancels a paid order and it is flagged for refund") | Covered |
| J5 late or duplicate payment after cancellation | `PaymentTests` ("A_payment_that_arrives_after_cancellation_never_reopens_the_order…", "The_same_notification_twice_is_applied_once", "Paying_twice_keeps_the_order_paid…"), `admin-orders` ("a second charge is flagged, and the administrator records the simulated refund once") | Covered |
| J6 administrator creates catalog, adjusts stock, low stock on the dashboard, storefront shows it, archive hides it | `admin-products`, `admin-inventory`, `journey-catalog`, `admin-stage08` (dashboard) | Covered; the low-stock tile is asserted in the dashboard tests, not in the same single journey |
| J7 two customers, last unit | `Ten_customers_for_the_last_unit_make_one_order_and_never_oversell`, `Ten_requests_with_one_key_at_once_make_one_order`, `CatalogConcurrencyTests` | Covered (API level, real database) |
| J8 deactivate, sessions revoked, reactivate, administrator is 404, activity log, settings affect new orders only | `CustomerAdminTests` (all eight), `admin-stage08` (both), `OrderPlacementTests` ("An_order_is_unchanged_by_later_…") | Covered |
| J9 token expiry, rotation, reuse, sign-out, password reset | `SessionTests` (expiry, reuse within 10 s, replay revokes), `auth` (sign-out, reset link once, deactivated account, two tabs), reset tests | Covered |
| J10 no administration access, no other customer's data | `AuthorizationTests` matrix, IDOR tests, `auth` ("keeps a customer out of administration", "the server refuses what the browser hides") | Covered |

## Database reconciliation

The 33 rules in `tools/reconciliation/reconcile-orders.sql` ran over **every test database of the full integration run**, just before each was dropped (70 databases holding 152 orders, 526 stock movements, 33 payment attempts, 27 coupon redemptions and 7 refunds in total; 102 of the orders are in one shared database).

| Database | Result |
|---|---|
| 69 of 70 integration databases | **All 33 rules pass** |
| 1 shared integration database (102 orders) | 11 violations in four rules: R2 (2 variants), R5 (3 coupons), R15 and R15b (3 customers each). **All are written by test set-up code, not by the application**: `CartHarness` sets stock directly (`SetProperty(i => i.Quantity, stock)`), `CheckoutHarness` sets a coupon counter directly (`RedeemedCount`), and three tests set `IsActive = false` directly in the database. The rules correctly flag rows a person did not create through the application. No application path violates a rule |
| `ECommerce_Test_E2E` after the final Chromium run | All 33 rules pass (the suite starts that database fresh for each worker run, so it holds little: 1 order) |
| Performance database (20,000 generated orders) | 28 of 33 pass. The five that fail (one movement per order line, stock restored on cancel, charges for paid electronic orders, order history, invoice per order) fail **by construction**: the bulk script writes orders without movements, history or invoices |

The dashboard figures were compared with the same SQL on the performance database: gross 5,481,220.00, refunded 187,040.00, net 5,294,180.00, 17,882 counted orders, all equal to the API's summary (2,001 accounts, of which 2,000 customers). The reconciliation hook now reads the rule table (a result set was added in Stage 08) and appends one block per database; the hook silently failed before this change.

## Fresh clone

The repository was cloned to a temporary folder and the README followed: `dotnet tool restore`, `dotnet restore --locked-mode`, `dotnet ef database update` into a scratch database, `seed-reference`, `seed-demo` (9 products), `npm ci` in `frontend/`, and `ng build`. All succeeded. The scratch database and the clone were removed. `ECommerce_Dev` was not touched at any point.

## Known limitations of this verification

- The full Chromium suite ran on one worker; the same-time load tests use ten simultaneous requests, not production traffic.
- Firefox payment flake: not explained.
- WebKit: partial (above).
- No real device, native-language review or screen reader.
