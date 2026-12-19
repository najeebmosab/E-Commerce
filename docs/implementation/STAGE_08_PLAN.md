# Stage 08 Plan: Administration, Dashboard, Notifications and Settings

**Status: prepared 2026-12-19, not authorised. Nothing is implemented.** It plans the approved [roadmap](IMPLEMENTATION_ROADMAP.md#stage-08--administration-dashboard-notifications-settings) scope. Preparing this plan does not authorise building it (DEC-077).

**Goal:** the administrator sees correct, reproducible figures (payment-date revenue in Asia/Jerusalem days), manages customers safely, edits the approved store settings with validation, and reads the essential activity log, all without changing any Stage 01 to 07 behaviour.

## 1. Recovered state

| Item | Finding |
|---|---|
| Stages | 01 to 07 closed (DEC-059, 063, 072, 074, 076, 084). Stage 08 not started: no dashboard, customer, settings or activity code exists on either side. Stage 07 is not touched by this plan. |
| Last verified test run (Stage 07) | 399 backend, 227 frontend, 403 browser (one worker, batches), 7 production-build checks. Baseline to keep green. |
| Git | Branch `main`, no remote. Git reports "dubious ownership" for this folder, so `git status` could not be read in this session; the global config was not changed (handoff rule). Confirm a clean tree before step 1. |
| Database | Not queried in this session: the connection string lives in the user secrets and was not read. Counts come from the [Stage 07 closure](../reports/STAGE_07_CLOSURE_REPORT.md) and [plan](STAGE_07_PLAN.md) (1 migration `InitialSchema`, 1 settings row: fee 30.00, free threshold 300.00, tax 18.00). `ECommerce_Dev` must be re-read at step 1; it is never reset or reseeded. |
| Frontend admin | Routes: overview (a development placeholder), products, categories, inventory, orders, coupons. No customers or settings route. Navigation is progressive: entries are added in the stage that builds the page. |

## 2. Scope

In (roadmap Stage 08; acceptance AC-DSH-01 to 08, AC-USR-04, AC-USR-07, AC-NTF-01, AC-LOG-01, AC-SET-01 to 03):

- **PG-A01 Dashboard:** refund-required alert, headline net revenue, order and customer counts, daily chart (7 or 30 days) with a table alternative, recent orders, low stock, best sellers.
- **PG-A06 Customers:** list with search and paging; detail with contact data and orders; deactivate and reactivate.
- **PG-A08 Settings:** store, inventory, shipping, tax, notification switches; read-only activity log tab.
- **Notifications:** only the four order-event e-mail switches (BR-NTF-01); the sending side already exists.

Out: employee management, dynamic permissions, in-app notification centre, push, SMS, queues or brokers, audit search, retention or export, profit or forecast reports, new dependencies.

## 3. Architecture review (the twelve questions)

### 3.1 Tables that already exist: all of them

| Need | Table or column | Status |
|---|---|---|
| Revenue by collection date | `Orders.PaidAtUtc` (filtered index `IX_Orders_Collected` including `GrandTotal`, `PaymentMethod`) | Written by Stage 07 (COD on Delivered, electronic on the verified notification) |
| Refunds by recorded date | `Refunds.RecordedAtUtc`, `Amount`, `PaymentAttemptId` (index `IX_Refunds_RecordedAtUtc`); `PaymentAttempts.IsApplied`, `NeedsRefund` | Written by Stage 07 |
| Order counts, recent orders | `Orders.PlacedAtUtc`, `Status`, indexes `IX_Orders_PlacedAt`, `IX_Orders_Status_PlacedAt` | Exists |
| Best sellers | `OrderItems` (`IX_OrderItems_ProductId` includes `OrderId`, `Quantity`), `IX_Orders_PaidStatus` | Exists |
| Low stock | `InventoryItems`, `StoreSettings.LowStockThreshold` | Used by Stage 05 inventory list |
| Customers | `AspNetUsers` (`IsActive`, `DeactivatedAtUtc`, `CreatedAtUtc`, `PhoneNumber`), `AspNetUserRoles` | Exists; deactivation is already enforced on every request and refresh (`AccountService`, DEC-021) |
| Settings | `StoreSettings` (single row, `RowVersion`, all CHECK constraints for BR-SET-02) | Exists, **read** by cart, checkout, inventory, invoice and e-mail code; no code writes it except the seeder |
| Activity | `AuditLogEntries` (`IX_AuditLogEntries_CreatedAt`, `_Target`) | Written by catalog, coupon, inventory and order code; no reader yet |
| Notification | `EmailOutbox` (one row per order and event), `StoreSettings.Notify*` | Switches already honoured when a message is queued (`OrderOperations.QueueEmailAsync`) |

### 3.2 Endpoints that already exist

None of the nine Stage 08 endpoints is implemented. All nine are in [`API_ENDPOINTS.md`](../api/API_ENDPOINTS.md) and `openapi.yaml`: `GET /admin/dashboard`, `GET /admin/dashboard/sales`, `GET /admin/customers`, `GET /admin/customers/{id}`, `POST /admin/customers/{id}/deactivate`, `POST …/reactivate`, `GET /admin/settings`, `PUT /admin/settings`, `GET /admin/activity-log`. Reused as they are: `GET /admin/orders?customerId=` (filter already exists), `GET /admin/inventory` low-stock filter, the admin order detail.

### 3.3 Contract gaps (proposals; written into the contract when step 1 starts)

| Gap | Proposal |
|---|---|
| `DashboardSummary` has no stated period | Totals are all-time (contract as written); the chart carries the 7 or 30 day figures. See D1. |
| Number of rows in `recentOrders`, `lowStock`, `bestSellers` | 10, 10, 5 (BR-DSH-02 says 10 recent orders; the other two are proposals). |
| `GET /admin/dashboard/sales`: `days` values | Only 7 or 30; anything else is 400 `validation_failed`. The last day is today (Asia/Jerusalem); days with no activity are present with zeros. `SalesDay.date` is `yyyy-MM-dd` (Jerusalem day). |
| `AdminCustomerSummary.orderCount` | Counts all orders of the customer, any status (a customer's history); the dashboard count rule (BR-DSH-02) is a different number and is labelled differently. See D5. |
| Customer list filter | Contract has `q` only. Propose an optional `status` (`active`, `inactive`), additive. Order: newest first. See D5. |
| `AdminCustomer.recentOrders` | Latest 10, plus a link to `/admin/orders?customerId=` (exists) for the full history. |
| `ActivityPage` | Paging only, newest first. `details` is the stored JSON; `actorName` is the administrator's name, null for System. See D3. |
| `Settings` PUT | Whole-document replace with `rowVersion` (409 `concurrency_conflict` on a stale copy). Free delivery threshold null means no free delivery. |
| Audit `TargetId` for a customer | `AuditTrail.Add` takes an `int` target; a customer is a GUID. Add a `string`/`Guid` overload (the column is `varchar(64)`; no schema change). |

### 3.4 Is a migration required? **No.**

No column, index or constraint is missing for the approved scope. Two things were checked and decided not to need one:

- A dashboard query that is slow would first be fixed in the query, not with an index. If measuring at step 2 shows that an extra index is genuinely needed, work **stops** and asks the owner with the exact index, the measurement and the smallest migration.
- In-app notification history or read state would need a table. It is not in the requirements or schema (see D4); **not proposed**.

### 3.5 What Stage 03 to 07 gives us (reuse)

| Existing | Use |
|---|---|
| `AdminControllerBase` (Admin policy, no-store), the `AuthorizationTests` matrix, rate-limit policy of 300 per minute | Every new endpoint is added to the matrix; a missing one fails the test (SEC-06) |
| `Result<T>`/`AppError`, ProblemDetails mapping, `ICurrentUser` | Same pattern as `AdminOrderService` |
| `AuditTrail` (saved in the same transaction as the change) | Customer status and settings changes |
| `AdminOrderService` list/detail, `AdminOrderSummary`, `OrderStatusChip`, order-needs-refund query | Dashboard recent orders and refund alert; customer detail orders |
| `InventoryService` low-stock rule (available ≤ threshold) | Dashboard low-stock list: same query, so the two screens cannot disagree (AC-INV-04) |
| `TimeProvider` | All time logic, so tests can fix the clock |
| Frontend: admin layout and routes, `data-list`, `pagination`, `search-box`, `filter-chips`, `status-chip`, `order-status`, `price`, `form-field`, `toggle-switch`, `tabs`, `confirm-dialog`, `toast-outlet`, `empty-state`, `error-state`, `skeleton`, `resource-state`, `error-summary` | All pages; no new shared component except the chart |
| The orders/coupons admin pages (list, filters, paging, concurrency toast) | Patterns for the customers and settings pages |
| Dev e-mail as `.eml` files | Notification verification |

New frontend component: one small SVG sales chart with a table view (already approved in [`FRONTEND_ARCHITECTURE.md`](../architecture/FRONTEND_ARCHITECTURE.md), "a small SVG component of our own"). **No chart library.**

### 3.6 Dependencies: **none required.** .NET, EF Core and `TimeZoneInfo` cover the backend; Bootstrap, Bootstrap Icons, ng-bootstrap and ngx-translate cover the frontend. No package will be added. (Asia/Jerusalem needs time-zone data on the host; the test run proves it on this machine, see risk R2.)

### 3.7 Caching: **not needed.** Single administrator, small data set (150 products, few orders). All aggregates are bounded range queries over existing indexes. Settings are read per request today and stay so (a cache would make a settings change not "reflect at once", AC-SET-01). Revisit only if a measurement fails.

## 4. KPI definitions (the formulas to implement and test)

Time zone **Asia/Jerusalem** (IANA id; DST handled by the zone, so a day can be 23 or 25 hours). A "day" is a calendar date there. The boundaries are computed in .NET from the zone and passed to SQL as UTC half-open ranges `[startUtc, endUtc)`; no `AT TIME ZONE` in SQL (not translatable by EF, and Windows/IANA names differ). Collected rows in a 7 or 30 day window are few, so they are bucketed in memory; all-time totals are SQL `SUM`s.

| KPI | Formula | Source rule |
|---|---|---|
| **Gross collected revenue** (total, or one day *d*) | `SUM(Orders.GrandTotal)` where `PaidAtUtc IS NOT NULL` (and `PaidAtUtc` falls in day *d*). Electronic: time the verified success was applied. COD: time collection was recorded on delivery. Zero-total orders never get `PaidAtUtc` as revenue (their total is 0, adding nothing). Duplicate and late charges are attempts with `IsApplied = 0`, never on the order, so never counted. A later cancellation does **not** remove an already collected amount from gross. | BR-DSH-01, DEC-049, AC-DSH-01, 06, 07 |
| **Refunded amount** (total, or day *d*) | `SUM(Refunds.Amount)` where the refund's `PaymentAttempt.IsApplied = 1` (only charges that were counted as revenue) and `Refunds.RecordedAtUtc` falls in day *d*. Refunds of duplicate or late charges (`IsApplied = 0`) are excluded. | DEC-056, AC-DSH-07, 08 |
| **Net revenue** ("total sales") | `gross − refunded`, for the same scope. A day can be negative. Money owed but not yet recorded stays in net and is shown by **Refunds owed**. | DEC-049, DEC-056, AC-DSH-01, 08 |
| **Refunds owed** (`ordersNeedingRefund`) | Count of orders having a `PaymentAttempt` with `NeedsRefund = 1` and no `Refund` row, i.e. the same predicate as the admin orders "needs refund" filter (so the alert and the list agree). | BR-PAY-06 |
| **Total orders** | Count of orders whose status is neither `Cancelled` nor `PendingPayment`. | BR-DSH-02, DEC-014, AC-DSH-02 |
| **Orders per day** (chart) | The same count restricted to `PlacedAtUtc` in day *d* (order **creation** date, not collection). See D2 for the exclusion. | BR-DSH-02, DEC-049, AC-DSH-06 |
| **Total customers** | Count of users in role `Customer`, active or deactivated. Admins never counted. | BR-DSH-02 |
| **Recent orders** | Latest 10 orders of any status by `PlacedAtUtc` (then `Id`) descending. | BR-DSH-02, AC-DSH-03 |
| **Low stock** | Variants with available quantity ≤ `LowStockThreshold` (6 is not low at 5; 5 is), most depleted first, 10 rows plus the total count; same query as inventory. | BR-INV-06, AC-INV-04 |
| **Best sellers** | `SUM(OrderItems.Quantity)` per product over orders with `PaymentStatus = Paid` and `Status <> Cancelled`; ties broken by product name; top 5. | BR-DSH-01, DEC-014, AC-DSH-04 |
| **Chart series** | 7 or 30 consecutive Jerusalem days ending today, zeros included; the series totals equal the sum of its days, and equal the gross, refunded and net of that window (AC-DSH-05). The table alternative shows the same numbers. | BR-DSH-01 |

Money is `decimal(18,2)`, currency ILS, formatted by the existing price component. Never computed in the browser.

## 5. Customer administration

- **List:** search `q` over name and e-mail (case-insensitive, parameterised, length limit), optional `status`, `page`/`pageSize` (default 20, max 100), newest first. Only users in role `Customer`; an Admin id is 404 in every customer endpoint.
- **Detail:** name, e-mail, phone, language, joined date, status and deactivation date, order count, latest 10 orders with a link to the full filtered order list. **Never** any credential, hash, token, security stamp, session or lockout detail. Saved addresses are not shown (the delivery address already appears on each order); see D5.
- **Actions:** deactivate and reactivate exactly as approved (T10, DEC-021): `IsActive`, security stamp changed, all sessions revoked, audit entry, in one transaction; naturally idempotent; reactivation requires a new sign-in. Existing orders carry on (pending ones expire, payment notifications still process). The confirm dialog states the consequences (design spec).
- **Not built:** edit of a customer's data, password reset by admin, delete, roles or permissions, impersonation.

## 6. Notifications

The sending side is complete and unchanged: the four events queue one `EmailOutbox` message in the customer's language, only when the matching switch is on, and a failure never fails the order. Stage 08 adds only **the four switches in the settings page** and tests AC-NTF-01 end to end (switch off, status change, no `.eml`; switch on, one `.eml` in the customer's language; sender failure, order still succeeds). In Production nothing is delivered (existing rule, documented, not changed). No in-app notification list, no read state (not in schema or requirements). The admin sees a refund-required alert on the dashboard (existing data).

## 7. Settings

Fields and validation (BR-SET-01/02, schema CHECKs mirrored in the API so the user gets field errors, not a database error): store name 1 to 100; contact e-mail valid, ≤ 256; phone ≤ 30; address ≤ 300; low-stock threshold whole number ≥ 0; delivery fee ≥ 0 with two decimals; free delivery threshold empty or ≥ 0; tax rate 0 to 100 with two decimals; four booleans. All-or-nothing. `rowVersion` guards two admins. The response never contains a secret and the API has no field that could hold one (BR-SET-03); nothing from `appsettings`, user secrets or the connection string is exposed.

Effects (verified by test, not assumed): new quotes and orders use the new fee, threshold and tax at once; orders already placed keep their stored fee, tax and seller snapshot (invoices unchanged); the low-stock threshold changes the inventory and dashboard lists together; a changed contact e-mail or store name appears in later invoices and in the storefront wherever it is already read (`StorefrontService`); defaults (fee 30, threshold 300, tax 18, stock threshold 5, all switches on) are preserved and are what a fresh database seeds. A change of tax rate while a customer is in checkout is already handled by the Stage 07 `total_changed` flow.

## 8. Activity log

Read-only list, newest first, paged. Shows time, administrator, action, target, readable details. The log records actions from Stages 04 to 07 and from this stage (customer deactivated/reactivated, settings changed). Settings entries store **field names with old and new values only for non-sensitive fields** (all settings fields are non-sensitive; none is a secret). No editing, deleting, export or search (OOS-11). Unknown or future action names render as their raw code, so the page never breaks; display texts exist in EN, AR and HE for every action currently written.

## 9. Authorization, security, privacy

- Every endpoint inherits the Admin policy and no-store headers; the matrix test lists the nine routes for anonymous (401), Customer (403) and Admin (200) (AC-USR-05, SEC-06).
- SEC-05 completed: an access token is refused after deactivation, sign-out and reset (deactivation case tested through the new endpoint, AC-USR-07: the next request, including order placement, creates nothing).
- Customer data is personal data: shown only to Admin, never logged to the audit `details` (the audit stores the customer id, not the e-mail), never placed in URLs except the opaque id; search terms are not logged.
- The audit/activity API returns no stack traces, tokens, hashes, IP addresses or user agents. `CorrelationId` is not shown.
- Dashboard and lists send only the fields the screen needs; money and counts are computed on the server; the browser trusts none of it for anything stateful.
- Admins cannot be deactivated through the customer endpoints; an administrator cannot lock themselves out by this route.
- Settings text fields are plain text, encoded on output (Angular), length-limited; no HTML.
- Concurrency: settings and customer status use the existing `rowVersion`/transaction patterns; customer deactivation is idempotent under double click.

## 10. Performance

All dashboard figures are index-supported (3.1). Bounded work: 7 or 30 days of collected rows and refunds; best sellers grouped over `OrderItems` joined to the paid-orders filtered index; low stock is the existing inventory query with `TOP 10`. Targets for the owner's approval: dashboard and chart each p95 under 500 ms on the demo data (the existing audit uses 800 ms for sign-in, see PF-001). The dashboard is split into two calls (summary and series) as the contract already does, so the chart can load independently and the page shows skeletons. A query-count test (like `QueryCountTests`) pins the number of SQL statements per endpoint so an N+1 cannot slip in. Measured and recorded in the Stage 08 report; PF-001 to PF-003 are not worked on.

## 11. Proposed sequence

Each step is built, tested and checkpointed before the next. Memory-safe workflow: one heavy workload at a time (backend tests, frontend tests, Playwright one worker in sequential batches, production build), checkpoint file after each step, no re-run of green work.

| Step | Content | Gate |
|---|---|---|
| 0 | Owner decisions D1 to D8; confirm clean git tree; re-read the database counts read-only; write contract additions (3.3) into `API_ENDPOINTS.md` and `openapi.yaml` | Owner approval |
| 1 | **Settings and activity backend:** `GET/PUT /admin/settings`, `GET /admin/activity-log`, audit overload, settings audit entries; tests: validation matrix, concurrency, secrets absent, effects on quote/inventory/e-mail | Backend tests green |
| 2 | **Customers backend:** list, detail, deactivate, reactivate; tests: privacy, ownership of the admin boundary, T10, AC-USR-07, paging and search | Backend tests green |
| 3 | **Dashboard backend:** summary and sales series; known-data-set tests for every KPI, midnight and DST boundaries, query counts | Backend tests green, figures reconciled to hand-computed values |
| 4 | **Frontend foundation:** admin API services and models, navigation entries (Customers, Settings; Customers and Settings go under "More" on phones), EN/AR/HE texts | Frontend unit tests |
| 5 | **Settings and activity pages** | Unit tests, browser batch |
| 6 | **Customers pages** | Unit tests, browser batch |
| 7 | **Dashboard page and SVG chart** (replaces the development placeholder; keeps sign-out and back-to-store access) | Unit tests, browser batch |
| 8 | **Verification sweep:** E2E-07, languages, RTL/LTR, light/dark, mobile/desktop, accessibility (axe), production build, database reconciliation, security review, Stage 08 reports and closure documents, `PROJECT_STATUS.md`, `NEXT_TASKS.md`, `DECISIONS.md` updates | Owner review, then closure |

## 12. Test strategy

**Backend (real SQL Server, existing `ApiFactory`/harnesses, fixed `TimeProvider`):**

- *Dashboard figures:* a seeded known data set with hand-computed expected values for gross, refunded, net, order counts, customers, best sellers, low stock, refunds owed; every figure also recomputed by an independent raw-SQL reconciliation query in the test.
- *Payment-date revenue:* order placed day 1 and collected day 2 counts in day-1 orders and day-2 revenue (AC-DSH-06); COD collected on delivery; electronic collected on notification; duplicate charge, late payment, zero-total and cancelled-unpaid add nothing (AC-DSH-07); refund on a later day reduces that day's net, leaves the collection day unchanged, may go negative (AC-DSH-08); refund of an unapplied charge not subtracted.
- *Asia/Jerusalem boundaries:* 23:59:59 and 00:00:00 local either side of midnight in winter (UTC+2) and summer (UTC+3); the DST changes of 27 March 2026 (23-hour day) and 25 October 2026 (25-hour day); 7 and 30 day windows crossing them; the series sums equal the window totals.
- *Counts, best sellers, low stock:* exclusion rules, ties, threshold 5 vs 6, threshold changed in settings.
- *Customers:* search, status filter, paging bounds, invalid paging 400; privacy (no hash/stamp/token in any customer response, checked by scanning the JSON); Admin id is 404; T10 transaction, sessions revoked, old token 401, idempotency, audit entry, reactivation needs sign-in (AC-USR-04, 07).
- *Authorization:* `AuthorizationTests` matrix extended with the nine routes; the "new endpoint missing from the matrix fails" check keeps working.
- *Settings:* every validation rule (negative fee, tax 101, 5.5 threshold, malformed e-mail, over-length), nothing saved on failure, concurrent edit 409, defaults preserved, tax and shipping reflected in `POST /checkout/quote` and the placed order, old orders unchanged, secrets absent from the JSON.
- *Notifications:* four switches x on/off, language, mail failure leaves the order, no duplicates.
- *Activity log:* each action type from BR-LOG-01 creates an entry with actor, target and time; list is read-only (no PUT/DELETE route; 405); no secrets in details; paging.
- *Database:* extend the read-only reconciliation script (`tools/reconciliation/reconcile-orders.sql`) with dashboard-vs-table rules; run it over the test and browser-test databases; `DatabaseSchemaTests` must still pass unchanged (proves no schema drift).
- Concurrency (customer deactivate x20 double submit, settings save x2) repeated 20 times as the roadmap requires for concurrent code.

**Frontend unit:** services, models, chart geometry and its table, form validation messages, guards unchanged, every new text key present in en/ar/he (the existing i18n completeness test).

**Browser (Chromium, one worker, sequential batches, checkpoint file after each):** E2E-07 (the admin day: dashboard, change a setting, see it in the next quote, deactivate a customer, see the entry in the log); EN, AR, HE; RTL and LTR; light and dark; 360, 768 and 1280 px; keyboard use, focus, labels, contrast and chart table alternative with axe; admin-only access; deactivated customer blocked in the browser; empty states ("no sales yet"). Production build including the lazy-loaded admin chunks and the translation files.

**Not re-run unnecessarily:** Stage 01 to 07 suites run once as the regression gate at step 8 and once after any shared change; green results are recorded in the checkpoint and not repeated.

## 13. Risks

| ID | Risk | Mitigation |
|---|---|---|
| R1 | Revenue figures wrong at midnight or DST | Boundaries computed once in one helper, tested with fixed clocks across both DST changes |
| R2 | The Asia/Jerusalem zone id is missing on a host (no ICU/tzdata) | Test on this machine; startup check that fails clearly; deployment note |
| R3 | Dashboard and orders/inventory disagree | Reuse the same predicates and queries; reconciliation tests |
| R4 | Gross keeps counting a cancelled paid order | Intended (DEC-049/056: past gross is never rewritten); the refund reduces net on the day recorded; documented in the UI help text |
| R5 | Customer data leaks through audit, logs or responses | Allow-listed DTOs, JSON scan test, no e-mail in audit details |
| R6 | A settings change surprises an open checkout | Existing `total_changed` flow; tested |
| R7 | Memory pressure from running the suites | Memory-safe workflow of section 11 |
| R8 | Scope creep into Stage 09 (hardening) | Only what blocks Stage 08 is touched; everything else stays in the list below |

## 14. Unresolved decisions for the owner

| ID | Question | Recommendation |
|---|---|---|
| D1 | Dashboard headline totals: all-time (contract as written), or for the chosen 7 or 30 days? | All-time totals in the summary (no contract change) and the chosen window shown in the chart header and table; labelled clearly. |
| D2 | Do the **daily** order counts exclude Cancelled and Pending Payment like the total (BR-DSH-02 states the exclusion only for the total)? | Yes, the same rule, so the chart adds up to the total over the same period. |
| D3 | Which activity entries are shown: all `AuditLogEntries` (including customer security events such as `security.account_locked`) or only Admin and System actions? | Admin and System actions only (BR-LOG-01 lists administrative actions); security events stay in the table for Stage 09. Paging only, no filters. |
| D4 | In-app notification history or read state is not in the requirements or schema. Confirm Stage 08 notifications are only the four e-mail switches (no new table, no migration). | Confirm. A history would need a migration and would be a new request. |
| D5 | Customer list: add the optional `status` filter; show recent orders and a link, not saved addresses; `orderCount` counts all orders. | Approve all three. |
| D6 | Best sellers 5 rows, low stock 10 rows, recent orders 10. | Approve. |
| D7 | Performance target p95 under 500 ms for the two dashboard calls on demo data. | Approve. |
| D8 | Deactivation is not available for Admin accounts through these endpoints (404), so there is no self-lockout. | Confirm. |

No dependency needs approval. **No schema migration is requested.** If any is found to be needed during build, work stops and asks first.

## 15. Open items preserved, not worked on

SE-001, PF-001 to PF-003, single `mergeKey` limit, deferred real-device, non-Chromium and screen-reader testing, native Arabic and Hebrew review, the admin product-options `[null]` observation, SEC7-01 to SEC7-03, reconciliation rules R2 and R5 (test-helper rows), the `Microsoft.Extensions.DependencyInjection.Abstractions` patch. A carried item is touched only if it directly blocks Stage 08, and then reported.

## 16. Ready to start?

**Yes, once the owner approves this plan and answers D1 to D8.** Nothing blocks it: tables, indexes, endpoints (as contract), reusable components and the approved rules are all in place, no migration and no dependency is needed. Nothing was pushed or deployed and nothing was implemented.
