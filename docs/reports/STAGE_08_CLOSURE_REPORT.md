# Stage 08 Closure Report: Administration (dashboard, customers, settings, activity log)

**Closed:** 2026-12-19, on the owner's instruction to close once an independent read-only review found no blocking defect (DEC-090). PF-004 was accepted by the owner as non-blocking (DEC-090).
**Reviewed revision:** `ef8cfa8`. The one review fix is in the closing commit.

## Independent review

A read-only review of the production code of commits `bc9fc8c` to `c43c5be` (backend services, controllers, DTOs, frontend pages), not the reports. Areas checked and result:

| Area | Result |
|---|---|
| Dashboard KPI formulas | Correct: gross by `PaidAtUtc`, refunds only for applied charges, net = gross − refunds, counts exclude Cancelled and PendingPayment |
| Revenue and refunds | Correct; empty sets sum to 0; a negative net is allowed |
| Asia/Jerusalem boundaries and DST | Correct: local midnight is converted once to UTC, half-open ranges, days of 23, 24 or 25 hours; Israel changes clocks at 02:00 so midnight always exists |
| Customer administration | Only Customer-role users are visible; listing is paged and sorted stably; counts are in the same query |
| Deactivate / reactivate | One transaction under the user lock, stamp renewed, sessions revoked, idempotent, audited with the id only |
| Admin-account protection | An Admin id answers 404 in every method, so nobody can lock out the administration |
| Settings validation | Text lengths, e-mail format, decimal ranges and scale checked in code before the database CHECKs; rowVersion conflict answers 409 |
| Historical order immutability | Orders keep the values they were made with; settings are read fresh, never cached |
| Notification switches | The four switches are honoured at the single e-mail enqueue point |
| Activity-log privacy | Only Admin and System entries; no correlation id, IP or customer data; details hold admin-entered or public store data only; rendered as text, never as HTML |
| Authorization | All routes inherit the Admin policy and no-store; the log has no write route |
| Query efficiency / N+1 | None; summary is 11 reads and the series 3, pinned by tests |
| Data exposure | No hash, token, stamp or lockout field in any response |
| Frontend flows | Confirmations state the consequences; conflicts, errors and empty states handled; strings are interpolated, no `innerHTML` |
| Accessibility / reflow | Reviewed; the reflow defect found earlier (D8-04) is fixed and covered by tests |
| Maintainability | Small services, no new package, no speculative abstraction |

Result: **no Blocking, High or Medium finding.** One Low finding:

| # | Severity | Finding | Outcome |
|---|---|---|---|
| R1 | Low | `ActivityLogService` did not dispose the `JsonDocument` it parsed per row, so pooled memory was returned only by the finalizer | Fixed: parsed in a `using` block |

## Verification after the fix

Focused regression: the dashboard, customer-administration, settings and activity-log integration tests, **59 passed, 0 failed**. The complete suites were not re-run, because the change is one disposal statement in one service. The full results of the verified revision stand: 458 backend, 247 frontend, browser run as in the [test report](STAGE_08_TEST_REPORT.md), 7 production-build checks, reconciliation 33 rules at 0.

## Open, non-blocking

PF-004 (dashboard summary p95 above 500 ms only under ten simultaneous requests; about 120 ms single request in Debug; to be re-measured in the deployment environment; no cache, no index, no migration); the chart table view returning to the chart when the period changes (D8-07); SE-001; PF-001 to PF-003; the single mergeKey limit; deferred real-device, non-Chromium and screen-reader testing; native Arabic and Hebrew review; the admin product-options `[null]` observation; the Stage 07 non-blocking security observations.

## State

Stage 08 is closed. Nothing is pushed or deployed; no migration; `ECommerce_Dev` untouched. Stage 09 (integration, hardening, implementation closure) is not started.
