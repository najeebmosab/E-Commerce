# Stage 09 Test Report

Stage 09 (integration, hardening, cleanup, documentation, portfolio readiness) is **implemented and awaiting owner review**. It is **not closed**. Figures below are from 2026-12-19 on the development laptop (i5-8250U, 8 GB, Windows 11), one heavy workload at a time.

## The frozen revision

| | |
|---|---|
| Application code revision **R2 (final)** | `e4de718`: R plus one stylesheet rule (`radio-cards.scss`, see D9-04) found by the WebKit smoke run in the closure round |
| Previous application revision R | `a5e2883`. Everything in the totals below ran on R unless a row says R2; the backend is identical in R and R2 (`git diff a5e2883 e4de718 -- backend` is empty) |
| Later commits | Tests, tools, configuration and documents only. `git diff --stat e4de718 HEAD -- backend/src frontend/src` is empty |
| Stage 08 closing revision | `d8a7b45` |

Everything in this report ran on R, on R2, or on a later commit that did not touch application code. Per the freeze rule, after R became R2 only the affected verification was repeated (frontend lint, unit tests and production build; the four Chromium spec files that cover checkout, the reflow checks, the storefront and accessibility; the WebKit and Firefox smoke tests that cover checkout). Each row says which revision it ran on.

## Totals

| Suite | Result |
|---|---|
| .NET unit and integration tests (`dotnet test --solution ECommerce.sln`, Debug, coverage on) | **463 of 463 pass** (0 failed, 0 skipped). Release build: 0 warnings, 0 errors |
| Frontend unit tests (Vitest, 40 files) | **247 of 247 pass** |
| Frontend lint | Passes |
| Frontend production build | Succeeds; initial bundle 417.18 kB raw, **103.84 kB transferred** (target 300 kB) |
| Production-build checks (`playwright.production.config.ts`) | **7 of 7 pass** (run twice, also after the stylesheet fix) |
| Chromium end-to-end | Closure run on R: **400 pass, 15 opt-in skipped, 0 failed** (415 tests, 26.4 min). On R2 the 34 tests of the four affected spec files: **34 pass** (table below) |
| Firefox smoke (60 tests) | **59 of 60 pass**; the one failure is an intermittent test (4 of 12 repeats failed) whose requests never reach the API; non-blocking, see below |
| WebKit smoke (60 tests, HTTPS dev server) | R: 40 pass. **R2: 44 pass, 16 fail**, none of the 16 an application defect: 13 are lazy chunks failing to load on the self-signed HTTPS dev server, 3 are tests that need more than the 30 s budget (they pass with a longer one). See below |
| Dependency audits | See the security review report |

Stage 08 closed at 458 .NET tests; Stage 09 added five (one failed-delivery refund test, two write-endpoint fuzz tests, two runtime-privilege tests).

### Chromium end-to-end

| Run | Tests | Result |
|---|---|---|
| Full run, app code before the stylesheet fix | 362 | 359 pass, **3 fail**: the administration reflow test in English, Arabic and Hebrew (defect D9-02, fixed) |
| After the fix: accessibility, responsive, shells, admin-stage08, reflow | 98 | 98 pass |
| New markup-injection test (SEC-19) | 1 | Passes |
| **Full run on the final application revision** (one worker, 27.5 min) | 415 (399 passed, 15 opt-in skipped, 1 failed) | **399 pass.** The one failure was my new markup test checking for the order e-mail once, while the e-mail is written by a background sender: a test defect (the existing checkout test polls for the same file). Changed to poll; the test then passes (1 of 1). The same test had passed when run alone earlier. The cause is inferred from the code and the pass on rerun, not from a trace of the failing run |
| **Closure run on R** (one worker, 26.4 min, after the markup test was changed to poll) | 415 (400 passed, 15 opt-in skipped, **0 failed**) | **All green, no unexplained failure.** Run once; not repeated |
| **After R2**: `checkout`, `orders-languages`, `storefront`, `accessibility` spec files (one worker, 5.4 min) | 34 | **34 pass** (includes the reflow, axe and language/theme checks of the checkout pages) |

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
| Firefox | 59 of 60 | The 19 first failures were test wording: Firefox reports a cancelled request as `NS_BINDING_ABORTED` and WebKit as `Load request cancelled`; the harness filter accepted only Chromium's text. Fixed in `support.ts`. **The remaining failure (T9-01), investigated in the closure round:** `checkout.spec.ts` "electronic payment: a failure, a new attempt, then success" failed 4 of 12 repeats, then 0 of 8, then 4 of 14 (one worker, same machine): intermittent and reproducible. In every failing repeat the trace shows the page in "Waiting for the payment result…" and the ten order polls (one every 2 s, each cancelled by the next) **never getting an answer**; the API log of those repeats has **no line at all** for those `GET /orders/{number}` requests, while the sandbox `complete` call and the signed notification before them were answered in 30 to 90 ms, and in passing repeats the polls are logged at 30 to 50 ms. So the application answered everything that reached it: the stall is between Firefox and the development server's proxy (a request that is never forwarded). Chromium has not shown it in any of its runs, and no application rule failed. **Classified as a browser/environment flake in the test setup, not a product defect, non-blocking.** One observation about the product, not a defect of this round: the payment page's poll uses `switchMap`, so a reply slower than the 2 s interval is discarded and never shown; it did not matter against a healthy server and was not changed |
| WebKit over `http://localhost` | About 30 session-dependent tests fail | WebKit refuses a `Secure` cookie set from plain `http://localhost`; Chromium and Firefox accept it. Shown with a standalone probe. This is an environment limit of the test setup, not an application defect: the real site is HTTPS. The `Secure` attribute was not weakened |
| WebKit over HTTPS (`E2E_WEB_HTTPS=1`, dev server `--ssl`), R | 40 of 60 | 20 failures. **Looked at one by one in the closure round:** 7 of the 20 were not environment: 6 were the 320 px checkout (`legend ... 28..785 of 320`) and 1 was the picture-size check. They are the two findings below. The other 13 were "Importing a module script failed" |
| WebKit finding 1: **application defect D9-04, fixed in R2** | At 320 px the checkout page scrolled sideways in WebKit only (document width 785 px) | The payment-method legend (`radio-cards.scss`) was laid out 757 px wide in WebKit, because the stylesheet kept the reset's `width: 100%` on a legend inside a grid fieldset. Found by measuring the live page; candidate rules were tried in the browser first. Fix: `width: auto; max-width: 100%` on that legend. After the fix the document is 320 px wide in WebKit; Chromium and Firefox pass |
| WebKit finding 2: a **test assumption**, not a defect | `storefront.spec.ts:94` expected `?w=480` | Playwright's Safari profile has a device pixel ratio of 2: the 331 px picture slot needs 662 pixels, so the browser correctly takes the 800 px original (no `?w=`). The test now accepts the 480 px copy at one device pixel per pixel and the original at two. Passes in Chromium, Firefox and WebKit |
| WebKit over HTTPS, R2 | **44 of 60** (16 fail) | **13** fail with "Importing a module script failed" on lazy-loaded chunks of the HTTPS development server (self-signed certificate); each of those tests passes when run alone (the registration test was run alone and passed), the count was 13 in two full runs, and the failing tests are the ones that open administration or sign-in pages late in a long run. The cause was **not fully isolated** (a certificate refusal is the likely one; it was not proven). **3** fail only on the 30 s test timeout (checkout, payment, orders and invoice in en dark, ar light, ar dark); with a 120 s limit they pass in 29.7 to 35.0 s. The same tests in Firefox take 24 to 33 s, so the 30 s budget is thin for the longest test; it was not changed |

**Conclusion:** public pages work in all three engines. Session, checkout and administration flows are verified in Chromium and Firefox. WebKit: the one application defect it found (D9-04) is fixed; what remains failing there is the local test environment (the `Secure` cookie on plain `http://localhost`, the self-signed HTTPS development server, and a test time budget), not application behaviour that has been seen to be wrong. **Classification: environment limitation, non-blocking.** WebKit over a trusted HTTPS certificate and a real Safari remain open (DV-05, recorded in `KNOWN_ISSUES.md`); the stated limits are that the module-script failures were not traced to a certificate refusal and that no real Safari was used.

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
- Firefox payment flake (T9-01): reproduced and bounded (requests never reach the API; browser-to-dev-proxy), root cause inside Firefox or the proxy not isolated.
- WebKit: partial (above); 13 module-script load failures in full runs not traced to a certificate refusal.
- No real device, native-language review or screen reader.
