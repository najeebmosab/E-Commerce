# Stage 08 Implementation Report: Administration, Dashboard, Settings and Activity

Plan: [STAGE_08_PLAN.md](../implementation/STAGE_08_PLAN.md). Tests: [STAGE_08_TEST_REPORT.md](STAGE_08_TEST_REPORT.md). Security: [STAGE_08_SECURITY_REVIEW_REPORT.md](STAGE_08_SECURITY_REVIEW_REPORT.md). Defects: [STAGE_08_DEFECTS.md](STAGE_08_DEFECTS.md). Screenshots: `docs/reports/screenshots/stage-08/` (20 pictures: four pages and the customer page, desktop English light, desktop Hebrew dark, phone Arabic light, phone English dark).

**Status: implemented and verified, awaiting owner review. Not closed.** No migration, no new package, nothing pushed or deployed, `ECommerce_Dev` untouched.

Local revisions: `bc9fc8c` backend, `f659e7d` frontend, `85d3666` tests and tooling, then the final revision listed in the handoff.

## What was built

**Backend (9 routes, all Admin-only, no-store).**

| Route | Purpose |
|---|---|
| `GET /admin/dashboard` | all-time gross, refunded, net, order count, customer count, orders needing a refund, 10 recent orders, 10 low-stock variants, 5 best sellers |
| `GET /admin/dashboard/sales?days=7|30` | one row per Asia/Jerusalem day: gross, refunded, net, orders |
| `GET /admin/customers`, `GET /admin/customers/{id}` | search by name or e-mail, `status` filter, paging; detail with order count and latest 10 orders |
| `POST /admin/customers/{id}/deactivate`, `/reactivate` | idempotent; Customer role only (an Admin id answers 404, D8); sessions revoked with reason `Deactivated`; audited |
| `GET`/`PUT /admin/settings` | whole-document replace with `rowVersion` (409 on conflict), server-side range checks, audited with the changed fields |
| `GET /admin/activity-log` | read-only, newest first, Admin and System actions only |

- Money rules as approved: revenue counts on `PaidAtUtc`; refunds on the day recorded and only for charges that were counted; net = gross − refunds and may be negative; zero-total orders add nothing; orders are counted on the day placed, never Cancelled or PendingPayment. Reporting days are Asia/Jerusalem days turned into UTC half-open ranges before SQL runs (DST on 27 March and 25 October 2026 is tested).
- Existing indexes are used (`IX_Orders_Collected`, `IX_Refunds_RecordedAtUtc`, `IX_Orders_PlacedAt`, `IX_Orders_Status_PlacedAt`). Nothing is cached.
- Query counts are pinned by tests: the summary is 11 reads (12 commands with the session check), the series 3 (4).
- Reused, not rewritten: `IAdminOrderService.ListAsync` for recent orders, a new `IInventoryService.LowStockAsync` for low stock (the existing search is unchanged).
- Deactivation: T10 transaction with the user lock, `IsActive` false, `DeactivatedAtUtc`, new security stamp, all sessions revoked. Audit rows carry the customer id and no details.
- Settings: trims text, explicit range and scale checks (a decimal-typed `Range` is required, see D8-01), audit `settings.updated` with `{changes:{field:{from,to}}}`. Changing tax or shipping affects new orders only (orders store their own amounts; a test places an order, changes the settings and checks that the old order is unchanged).

**Frontend.** Dashboard (refund alert first, five figures, 7/30-day chart drawn as in-house SVG with the same numbers in a table view, recent orders, low stock, best sellers, "no sales yet" state); Customers list and Customer detail (confirm dialogs that state the consequences, latest orders, link to all of the customer's orders); Settings (store details, low-stock threshold, delivery fee and free-delivery threshold, tax rate, four e-mail switches, conflict notice with a reload button) with the Activity Log as a second section (`?section=activity`). The orders page now reads `needsRefund` and `customerId` from the address and shows a notice with a button to clear the customer filter. Navigation: Customers and Settings in the side rail; on phones they sit in More. English, Arabic and Hebrew texts are complete and identical in keys. Shared components reused: data list, pagination, status chip, toggle switch, confirm dialog, filter chips, notice, price, skeleton, error and empty states. No PrimeNG, no chart library.

## Deviations and additions

- The summary returns `ordersNeedingRefund` (used by the alert); the plan listed it as a dashboard element.
- The chart is drawn left to right also in right-to-left languages (D8-03).
- The old administration placeholder page was deleted; `/admin` is now the dashboard. Its heading is "Overview" and the browser tab title follows the route title.
- `tools/reconciliation/reconcile-orders.sql` gained rules R14 to R16 and an all-time figures query; `tools/performance/` gained a dashboard data set and a measuring script.
- A pre-existing, test-only failure was repaired (D8-02).

## Limits to know

- Dashboard totals are all-time (D1); only the chart follows the 7/30-day choice.
- Notifications are the four e-mail switches only (D4); e-mail is still `.eml` files in development.
- The sales view (chart or table) is forgotten when the period is changed (D8-07).
- The dashboard summary is within target one request at a time, not with ten at once, see PF-005 in the [test report](STAGE_08_TEST_REPORT.md#performance).
