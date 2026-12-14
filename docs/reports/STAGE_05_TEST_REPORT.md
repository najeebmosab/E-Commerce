# Stage 05 test report

2026-12-14, revision `f3143a8`, development laptop, SQL Server 2022. The closing correction (`8045459`) was checked by focused tests, listed in the [closure report](STAGE_05_CLOSURE_REPORT.md#test-results); the figures below are those of `f3143a8`.

## Results

| Suite | Passed | Failed | Skipped |
|---|---|---|---|
| Backend (unit, architecture, integration on real SQL Server) | 246 | 0 | 0 |
| Frontend unit and component | 196 | 0 | 0 |
| Browser, three batches of one worker (115 + 123 + 74) | 312 | 0 | 0 |
| Production-build checks | 7 | 0 | 0 |
| **Total** | **761** | **0** | **0** |

Also: build with warnings as errors, 0 warnings; lint and Prettier clean; production build without warnings; the tests that send writes at once passed 20 consecutive times.

The screenshot specs are left out of a plain run. `screenshots-stage-05` was run by itself (3 tests); the earlier stages' were not run, because they overwrite their evidence.

## What the new tests show

| Requirement | Test |
|---|---|
| 5 is low, 6 is not; out of stock; counts; the stored threshold | `InventoryListTests` |
| Names and search in en, ar, he; SKU search; fallback to English | `InventoryListTests` |
| Every variant once across pages; size capped; bad queries refused | `InventoryListTests` |
| Administrators only, all three endpoints | `InventoryListTests`, `AuthorizationTests` |
| At most 5 SQL commands (list and history) | `QueryCountTests` |
| +10 and −3; reason, actor and time recorded | `StockAdjustmentTests` |
| Below zero, zero, no reason, a new total instead of a change: refused, nothing written | `StockAdjustmentTests` |
| The audit entry cannot be written → no stock change, no movement | `StockAdjustmentTests` |
| The same request again, and ten times at once (5 rounds): one change | `StockAdjustmentTests` (T-INV-01) |
| The same key with another variant, change or reason, also at once: refused, one change (added at `8045459`) | `StockAdjustmentTests`, `admin-inventory.spec.ts` |
| 30 removals at once from 7: exactly 7 succeed, stock ends at 0 | `StockAdjustmentTests` |
| 40 changes both ways at once; history adds up line by line | `StockAdjustmentTests` |
| Keyboard only; history; refusals; stock changed by another administrator | `admin-inventory.spec.ts` |
| Answer lost after saving, sent again: one change | `admin-inventory.spec.ts` |
| Focus when the adjusted row leaves the filtered list | `admin-inventory.spec.ts` |
| axe and no sideways overflow: en, ar, he × light, dark; 320, 390, 768, 1440 px; list and both dialogs | `admin-inventory.spec.ts` |
| 320 px with text at 200%; five entries in the tab bar | `reflow.spec.ts` |

## Database reconciliation

`ECommerce_Dev`, read only, after the run:

| Check | Result |
|---|---|
| Variants / without a stock row | 480 / 0 |
| Negative quantities | 0 |
| Quantity differs from the sum of its movements | 0 |
| History lines whose resulting quantity does not follow | 0 |
| Opening movements / adjustments | 423 / 0 |
| Units, low (≤ 5), out of stock | 11,521, 141, 57 |

Nothing was written to `ECommerce_Dev`. Writing tests used `ECommerce_Test_*` databases.

## Not verified

- Read latency of the new endpoints against the 500 ms target: not measured.
- Screen reader, real devices, browsers other than Chromium, native review of the Arabic and Hebrew texts: [deferred verification](../testing/QUALITY_GATES.md#deferred-verification), as before.
- Coverage was not measured again (floors are judged in Stage 09).
