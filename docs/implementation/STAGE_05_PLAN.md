# Stage 05 Plan: Inventory Management

**Status: closed 2026-12-14** (DEC-073, DEC-074; [closure](../reports/STAGE_05_CLOSURE_REPORT.md)). It plans the approved [roadmap](IMPLEMENTATION_ROADMAP.md#stage-05--inventory-and-stock-management) scope and adds nothing to it. The text below is the plan as approved.

**Goal:** an administrator sees the stock of every variant, corrects it with a reason, and can explain every quantity from its history.

## First task

**Stage 05, step 1:** `GET /api/v1/admin/inventory` (adminListInventory): one row per variant, search by name or SKU, the filters all, low and out, paging and the low-stock threshold, with its tests. Then step 2. Nothing starts before the owner authorises the stage. Stage 04 was closed on 2026-12-14.

## Scope

| Requirement | Rules | Acceptance | Step |
|---|---|---|---|
| FR-INV-01 quantity per variant | BR-INV-01 | AC-INV-01 | 1, 3 |
| FR-INV-02 adjust stock | BR-INV-01, 05 | AC-INV-02 | 2, 4 |
| FR-INV-03 movement history | BR-INV-05 | AC-INV-03 (adjustment part) | 2, 4 |
| FR-INV-04 low-stock indicators | BR-INV-06 | AC-INV-04 (inventory screen) | 1, 3 |

**Not in Stage 05:** orders and their movements (Stage 07), the dashboard list and changing the threshold in settings (Stage 08). The stored threshold (default 5) is read and shown.

**Expected changes:** no migration (`InventoryItems`, `StockMovements`, the unique `clientRequestId` index and the checks exist), no new package, the three endpoints already in the [contract](../api/API_ENDPOINTS.md#admin-inventory).

## Steps

Each ends with its tests passing and a local commit.

| # | Backend | Frontend | Tests |
|---|---|---|---|
| 1 | `adminListInventory`: one row per variant, search by name or SKU, filters all, low, out; paged; the threshold in the answer. At most 5 SQL commands | — | Threshold edge (5 is low, 6 is not), search in three languages, paging, admin-only matrix |
| 2 | `adminAdjustStock` (T7 of the [transaction strategy](../database/TRANSACTION_STRATEGY.md)): one conditional update that cannot go below zero, the movement and the audit entry in the same transaction; a repeated `clientRequestId` returns the first movement (since DEC-074, only for the same request). `adminListMovements` | — | T-INV-01; parallel adjustments never go negative; the same request twice changes stock once; history adds up to the quantity |
| 3 | — | PG-A04 list with `data-list`, `filter-chips`, `search-box`, `pagination`, `stock-indicator`; navigation link (DEC-060) | Loading, empty, error; phone and desktop |
| 4 | — | Adjust dialog with before → after preview (`sheet-frame`, `quantity-stepper`, `form-field`); movement history per variant | Keyboard only; refusal below zero and without a note; en, ar, he; light and dark |
| 5 | — | — | Full suites on one revision, reconciliation query on `ECommerce_Dev` (read only), reports |

## Risks

| Risk | Handling |
|---|---|
| Two administrators adjusting at once | The update is relative and conditional, never "set to"; tested in parallel |
| A double click or a retried request | `clientRequestId`, unique in the database |
| Long list (480 variants) | Paged; the reused list keeps one layout in the page |

## Questions for authorisation

None is needed to start beyond the authorisation itself. To confirm: the adjust dialog takes a signed change ("+10"), as the contract does, and not a new total.
