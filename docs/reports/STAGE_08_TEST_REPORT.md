# Stage 08 Test Report

Run on 2026-12-19, one heavy workload at a time, one browser worker. Plan: [STAGE_08_PLAN.md](../implementation/STAGE_08_PLAN.md).

## Totals

| Suite | Result | Stage 07 for comparison |
|---|---|---|
| Backend, whole solution (unit 42 + integration 416) | **458 passed, 0 failed, 0 skipped** | 399 |
| Frontend unit (Vitest) | **247 passed** in 40 files | 227 |
| Browser, whole suite (Chromium, one worker) | 393 passed, 6 failed, 13 skipped on the first complete run; every failure was fixed and re-run green (see below) | 403 |
| Browser, production build (`playwright.production.config.ts`) | **7 passed** | 7 |
| Lint (`ng lint`) | clean | clean |
| Production build (`ng build`) | no warnings; initial total 417 kB (104 kB transferred) | same |

The 13 skipped browser tests are the earlier stages' picture-taking specs, which run only on request. The first complete browser run happened before the reflow fix and the three expectation updates; after them the specs `reflow`, `auth`, `shells`, `translations` and `admin-stage08` (139 tests) passed, `reflow` and `admin-stage08` again after the last style change (27 passed). The whole browser suite was **not** run a second time end to end.

New tests: 59 backend (Dashboard 19, CustomerAdmin 8, SettingsAndActivity 32, plus the nine routes added to the authorization matrix), 20 frontend, 9 browser (E2E-07, the deactivated customer, and 6 layout and accessibility runs: English, Arabic and Hebrew, each light and dark, at 320, 768 and 1440 px, with the axe rules for WCAG A and AA; plus one screenshot spec).

## What the tests cover

- **KPI correctness.** Gross, refunded, net (also negative), payment-date reporting (an order placed on one day and paid on another), late payments, zero-total orders, refunded-then-cancelled orders, order and customer counts, best-seller ordering and ties, low stock, recent orders. Jerusalem day boundaries at 23:59:59, 00:00:00 and one tick after; DST days around 27 March and 25 October 2026; 7 and 30 day windows; days with no activity are present with zeros.
- **Customers.** Search by name and e-mail, status filter, paging, newest first, detail with latest ten orders and the all-orders count, deactivation and reactivation (sessions revoked, sign-in refused, order and token use refused, idempotent, audited), Admin accounts answer 404 and are never changed, unknown ids 404.
- **Settings.** Validation for every field (range, scale, length, format, trims), whole-document replace, `rowVersion` conflict 409, tax and shipping changes affect the next quote only, historical orders unchanged, the four e-mail switches control the e-mails that are queued, audit rows with the changed fields.
- **Activity log.** Admin and System actions only, newest first, paging, no correlation id, details parsed, read only (POST, PUT and DELETE are refused), nothing for customer actions.
- **Authorization and privacy.** Each of the nine routes: anonymous 401, customer 403, admin 200; Admin responses carry no-store; no secrets, tokens or hashes in any response.
- **Languages, direction, themes, widths.** EN, AR and HE; RTL and LTR; light and dark; 320, 768 and 1440 px for the dashboard (chart and table views), customers, customer, deactivate dialog, settings and activity log; no sideways overflow and no automatically detectable accessibility violation. The 200 % text reflow test passes for the administration area at 320 px.
- **E2E-07.** Dashboard figures equal the API's figures; refund alert leads to the orders that need a refund; a setting is saved, survives a reload and is used by the next quote; invalid input is refused on the page; a customer is found, deactivated with a stated consequence, locked out, reactivated and deactivated again; the activity log shows the actions.
- **Database reconciliation.** `tools/reconciliation/reconcile-orders.sql` (now 33 rules, R14 to R16 are new) was run on the browser-test database after the full run: **every rule 0 violations**. Its all-time figures (gross 130.00, refunded 0.00, net 130.00, 7 counted orders, 8 customers at that moment) were taken from an independent query.

## Performance

Dataset: `tools/performance/catalog-data.sql` (500 products, 1,500 variants) plus `tools/performance/dashboard-data.sql` (2,000 customers, 20,000 orders over 90 days with 40,001 lines, 6,000 applied charges, 400 refunds) in a throwaway database `ECommerce_Test_Perf` (dropped afterwards). Method as in `QUALITY_GATES.md`: 20 warm-up requests, then 200 requests, 10 at a time, on the same laptop as the database and the load generator. API in Development environment.

| Request | Debug build p50 / p95 ms | Release build p50 / p95 ms |
|---|---|---|
| `GET /admin/dashboard` | 359 / **666** | 406 / **600** |
| `GET /admin/dashboard/sales?days=7` | 37 / 55 | 56 / 243 |
| `GET /admin/dashboard/sales?days=30` | 73 / 101 | 98 / 166 |
| `GET /admin/customers` (first page) | 20 / 30 | 22 / 38 |
| `GET /admin/customers?q=` (search) | 57 / 102 | 63 / 107 |
| `GET /admin/activity-log` | 14 / 23 | 12 / 20 |
| `GET /admin/settings` | 9 / 12 | 9 / 11 |

One request at a time the summary takes **107 ms p50, 120 ms p95** (Debug). Its parts: gross 8 ms, customer count 13 ms, best sellers 36 ms, recent orders about 33 ms, low stock about 38 ms.

**Result against D7 (p95 under 500 ms): met for the three series, customer and activity endpoints; not met for `GET /admin/dashboard` with ten requests at once (666 and 600 ms).** The machine runs SQL Server, the API and the load generator together, and ten simultaneous clients on one dashboard is far above real use (one administrator), but the target as measured is missed, so it is recorded as **PF-004** (non-blocking). No cache and no migration were added, because both need the owner's decision: a covering index for the best-sellers query (a migration) or a few seconds of caching (which would let the figures lag). Recommended: accept for now and re-measure on the deployment environment (with PF-001 to PF-003).

Query counts (pinned by tests): summary 11 reads, series 3 reads; no read per row.

## Not verified

Real devices, browsers other than Chromium, a screen reader, native Arabic and Hebrew review (all still deferred, unchanged); behaviour with the real SMTP provider (none exists); the deployment environment.
