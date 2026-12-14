# Stage 05 Closure Report

Date: 2026-12-14. **Status: CLOSED.** The owner approved closure with one correction and asked for the stage to be closed if the required gates stayed green (DEC-074). Final tested code revision: `8045459`.

Closing the stage does **not** make the application ready to publish.

## Completed scope

Inventory list with search and filters, stock adjustments with a reason, movement history, and their screens in three languages ([implementation](STAGE_05_IMPLEMENTATION_REPORT.md)). No migration, no new package.

## The correction

A `clientRequestId` used again:

| Second request | Answer |
|---|---|
| The same variant, change and reason (spaces around the reason ignored) | 201 with the original movement; nothing changes |
| A different variant, change or reason | `422 idempotency_key_reused`; nothing changes |

The code and status are those the API contract already had for this case. The adjust dialog shows that an earlier attempt had been saved and allows no further sending.

## Test results

**Full suites at `f3143a8`** (before the correction): 761 passed, 0 failed ([test report](STAGE_05_TEST_REPORT.md)).

**Focused regression at `8045459`**, the areas the correction touches, as the owner asked:

| Check | Result |
|---|---|
| Backend: `StockAdjustmentTests`, `InventoryListTests` | 34 passed, 0 failed |
| Backend: the tests that send writes at once, 10 runs | 6 of 6 in every run |
| Frontend unit: inventory | 22 passed, 0 failed |
| Browser: `admin-inventory.spec.ts` | 11 passed, 0 failed |
| Backend build with warnings as errors; lint; Prettier; production build | 0 warnings; clean; clean; succeeded |

The full suites and the production-build checks were **not** run again at `8045459`.

## Stage gate

| Gate | Result |
|---|---|
| 1 Warnings as errors, lint | Pass |
| 2 All tests, earlier stages included | Pass: full suites at `f3143a8`, focused regression at `8045459` |
| 3 Acceptance criteria (AC-INV-01, 02, 04; adjustment part of 03) | Pass |
| 4 Security checks, dependency audit | Pass with the recorded exception [SE-001](../security/SECURITY_EXCEPTIONS.md): 1 high and 17 moderate in build tools, 0 in production dependencies, `e2e/` and NuGet |
| 5 Documentation and `openapi.yaml` match the code | Pass |
| 6 Owner review | Pass (DEC-074) |

## Open after closure (none blocks Stage 06)

| Item | Kind |
|---|---|
| SE-001 | Must be resolved or re-decided before any public deployment |
| PF-001 sign-in p95, PF-002 blocking time, PF-003 largest paint | Before public release |
| Read latency of the inventory endpoints not measured | Optional |
| Screen reader, real devices, browsers other than Chromium, native review of Arabic and Hebrew, coverage | [Deferred verification](../testing/QUALITY_GATES.md#deferred-verification) |
| Review was by the implementing agent, not independent | Phase 05 |
| [Security observations](STAGE_05_SECURITY_REVIEW_REPORT.md#observations-no-change-made): no upper limit on a quantity, counts and rows read separately, search without option names | Recorded |

## Next

Stage 06, customer accounts and shopping cart: [plan](../implementation/STAGE_06_PLAN.md), prepared, not authorised for implementation.
