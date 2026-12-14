# Stage 04: final corrections and closure readiness

2026-12-14, code at `5d83dff`. **Later the same day the owner approved both open items and Stage 04 was closed** ([closure report](STAGE_04_CLOSURE_REPORT.md)). What follows is the state before that approval.

## Done

| Item | Result |
|---|---|
| Responsive pictures (DEC-070, PF-004) | `GET /media/{key}?w=320, 480 or 800`, made once from the stored file, never enlarged; `srcset` and `sizes` on cards, category tiles, product and administration pictures; width and height set. No schema change, no package, no stored picture replaced |
| Phone edit button (S4-07) | The buttons of a record have their own column |
| Brand filter panel (S4-11) | Price and availability come before the brands; six brands are listed (and any ticked one), the rest on request; en, ar, he |
| Oversized-picture warning | The test exception is **removed**; a new test uploads 2000 px and views it on a phone |
| Picture corrections (S4-12, S4-13) | **Prepared and rehearsed, not applied to `ECommerce_Dev`** (below) |

## Picture corrections awaiting approval

Applied on 2026-12-14 (DEC-072).

| | |
|---|---|
| Redrawn | 107 pictures whose floor shadow was cut at the frame. Objects unchanged; no difference further than 67 of 720 px from an edge |
| Linked to a colour | 176 side, top and close-up views (34 of them also redrawn) |
| Touched rows | 249 of 579. The nine original products: none |
| Staged in | `backend/src/ECommerce.Api/App_Data/demo-repair/` (not in Git) |
| Rehearsal | On a restored copy of `ECommerce_Dev`: dry run, apply, second run (no change), integrity checks all 0, rollback: rows identical to before and the same 579 files |
| Rollback | A journal holds what each row had; no row and no earlier file is deleted. Also a copy-only backup: `ECommerce_Dev_before_picture_repair_20261214.bak` in SQL Server's backup folder |

To apply, with the API stopped, in `backend/`:

```powershell
dotnet run --project src/ECommerce.Api -- repair-demo-pictures --dry-run
dotnet run --project src/ECommerce.Api -- repair-demo-pictures
dotnet run --project src/ECommerce.Api -- repair-demo-pictures --rollback   # to undo
```

Keep `App_Data/demo-repair/` afterwards: rollback needs its journal. Regenerate it, if lost, with `node tools/demo-catalog/build.mjs --repair`.

The original "Dune dome lamp" also has two views not tied to a colour. It was left as it is, with the other original products.

## Measurements

Picture data on `ECommerce_Dev` (before) and on the corrected copy (after), Chromium, empty cache, whole page scrolled, development server:

| Page, screen | Before | After |
|---|---|---|
| Product list, phone or desktop at 1x to 2x | 417 KB | 171 KB |
| Product list, phone at 3x / desktop at 2x | 417 KB | 287 KB |
| Front page, 1x to 2x phone | 188 KB | 78 KB |
| Front page, phone at 3x / desktop at 2x | 188 KB | 158 KB |
| Product page | 39 KB | 39 KB (the demo pictures are 720 px, already near what is drawn) |

Requests per page are unchanged (about 29 for a list page). Largest paint (PF-003) was **not** measured again: its element is text waiting for the application to start, which this work does not change. Initial bundle: 102 KB compressed.

## Request limit

The general limit (300 a minute per address) counts pictures. An uncached list page is about 29 requests, so **11 new pages within a minute from one address would be refused** (calculated). A test at a reading pace (424 requests in 255 seconds) met no 429. Pictures are cached for a year, so seen ones cost nothing.

**Approved and implemented** (DEC-071). The proposal, as made and then not implemented, because it changes the approved limits: count `GET /media/*` in a bucket of its own, 1,200 a minute per address; everything else stays at 300, and the stricter sign-in, recovery and upload limits are untouched.

## Verification

| Check | Result |
|---|---|
| Backend | 215 / 215 |
| Frontend unit tests, lint, production build (no warning) | 174 / 174 |
| Browser suite | 341 passed: 338 in three batches, and the 3 screenshot-only tests run alone |
| Production checks | 7 / 7 |
| `ECommerce_Dev` | 150 / 32 / 15 / 480 / 579 / 1, picture rows identical at the end of the rehearsal |
| Dependencies | None added. npm: 18 findings in development tooling (1 high, SE-001), 0 in production; NuGet: none |

Screenshots: [corrections](stage-04/corrections/) (the storefront from the corrected copy; administration from the browser-test database).

## Review

| Aspect | Finding |
|---|---|
| Security | The new parameter takes only three widths, so an anonymous caller can cause at most three files per existing picture; scaling is one at a time; the name check is unchanged. The repair command refuses Production |
| Simplicity and reuse | One helper for `srcset`, used by the shared picture components; the repair uses the upload pipeline |
| Maintenance | `media/sizes/` is a cache: not needed in backups |

## Remaining

| Item | State |
|---|---|
| Apply the picture corrections | Owner approval |
| Request limit for pictures | Owner decision |
| On a phone the filter sheet's "Show products" button still needs a scroll | Cosmetic, open |
| SE-001, PF-001, PF-002, PF-003, deferred verification | Open, required before public release |

## Readiness to close

Ready for the owner's review. Closing needs: the decision on the picture corrections (apply, or accept the pictures as they are), the request-limit decision (or accept it as recorded), and the owner's approval. Stage 05 is [planned](../implementation/STAGE_05_PLAN.md), not started.
