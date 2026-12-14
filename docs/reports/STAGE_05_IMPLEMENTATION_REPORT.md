# Stage 05 implementation report: inventory management

2026-12-14, final code revision `8045459`. **Closed** ([closure](STAGE_05_CLOSURE_REPORT.md)).

## What works

| Part | Result |
|---|---|
| `GET /api/v1/admin/inventory` | One row per variant: product and option names in en, ar or he (English when a translation is missing), SKU, quantity, low-stock flag, active flag, picture. Search by name in any language or by SKU; filters all, low, out; paging (20, at most 100); the stored threshold; how many variants are under each filter. 3 SQL commands |
| `POST /api/v1/admin/inventory/{variantId}/adjustments` | A signed change with a required reason. One conditional, relative update that cannot go below zero, the movement and the audit entry in one transaction. The same request repeated returns the first movement; its `clientRequestId` with different data is refused (`422 idempotency_key_reused`) |
| `GET /api/v1/admin/inventory/{variantId}/movements` | The history, newest first, paged, with who, why, when and the resulting quantity. Opening-stock movements from Stage 04 are part of it |
| Inventory page (PG-A04) | `search-box`, `filter-chips`, `data-list`, `stock-indicator`, `pagination`; loading, empty and error states; a navigation entry |
| Adjust dialog | `sheet-frame`, `form-field`, `quantity-stepper`: signed change (typed, or one step at a time), current → new preview, reason, errors |
| History dialog | Every change of one variant, ten to a page |

Screenshots: [`stage-05/screenshots/`](stage-05/screenshots/) (phone, tablet, desktop; en light, ar dark, he light).

No migration, no new package.

## Choices made while building

| Choice | Why |
|---|---|
| Two additions to the contract: `imageUrl` on a row and `counts` on the page | The approved page design shows a picture per row and a number on each filter. Both are additive; `openapi.yaml` is regenerated |
| "Low stock" includes out of stock | BR-INV-06: low means at or below the threshold |
| The dialog keeps one request identifier for as long as it is open | A retry after a lost answer cannot apply twice. If the fields were changed before the retry and the first attempt had been saved, the server refuses and the dialog says so |
| A change is limited to ±1,000,000 | The same limit as opening stock |
| The conditional update is a method of the inventory service, not yet an `IStockWriter` | Stage 07 is the second user; the [transaction strategy](../database/TRANSACTION_STRATEGY.md) names that interface and it should be extracted then |
| `data-list` has a new area, `toolbar` | Buttons with words do not fit the narrow actions column. Other lists are unchanged |

## Not in this stage

Orders and their movements (Stage 07), the dashboard low-stock list and changing the threshold (Stage 08).

## Commits

`34166dd` API, `7e2e14d` screens, `fb1da74` browser tests and visual fixes, `f3143a8` focus test, `8045459` the owner's closing correction.
