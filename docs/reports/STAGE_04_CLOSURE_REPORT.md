# Stage 04 Closure Report

Date: 2026-12-14. **Status: CLOSED.** The owner approved the final completion steps and asked for the stage to be closed if the required gates stayed green (DEC-072). Final code revision: `c62a1de`.

Closing the stage does **not** make the application ready to publish.

## Completed scope

| Delivered | Record |
|---|---|
| Catalog management: categories, brands, products, variants, pictures; public browsing, search, filters; three languages | [Implementation](STAGE_04_IMPLEMENTATION_REPORT.md) |
| Demo catalog of 150 products (DEC-069) | [Report](demo-catalog/REPORT.md) |
| Responsive pictures, phone list and filter corrections (DEC-070) | [Corrections](STAGE_04_CORRECTIONS_REPORT.md) |
| Picture corrections applied to `ECommerce_Dev` and a picture request limit (DEC-071, DEC-072) | [Below](#final-steps) |

## Final steps

| Step | Result |
|---|---|
| `repair-demo-pictures` on `ECommerce_Dev` | 249 rows changed (107 redrawn, 176 linked to a colour); a second run changed nothing |
| The nine original products | Picture rows identical before and after |
| Files | 579 before, 686 after: the 107 new ones; every row has its file; no earlier file deleted |
| Integrity | 150 products, 32 categories, 15 brands, 480 variants, 579 pictures, 1 account; every check of `verify.sql` is 0; no link to anything but a colour or finish of the same product; 249 audit entries |
| Running application | `check-api.mjs` passed; each variant of the 120 published products has a picture; choosing a colour shows that colour's pictures; no console warning |
| Picture sizes | As measured in the [corrections report](STAGE_04_CORRECTIONS_REPORT.md#measurements): 417 → 171 KB for a list page on a 2x phone |
| Picture limit | `GET /media/*`: 1,200 a minute per address, counted apart. The general 300 and the sign-in, recovery and upload limits are unchanged |

**Rollback**, with the API stopped, in `backend/`: `dotnet run --project src/ECommerce.Api -- repair-demo-pictures --rollback`. It needs `App_Data/demo-repair/journal-ECommerce_Dev.json`. A copy-only backup taken before the repair, `ECommerce_Dev_before_picture_repair_20261214.bak`, is in SQL Server's backup folder.

## Test results

| Suite | Passed | Failed | Revision |
|---|---|---|---|
| Backend | 216 | 0 | `c62a1de` |
| Frontend unit and component | 174 | 0 | `5d83dff`; frontend unchanged since |
| Browser, full | 341 | 0 | `5d83dff` |
| Browser, focused (storefront, administration products and brands, journey, languages) | 22 | 0 | `c62a1de` |
| Production build checks | 7 | 0 | `5d83dff` |

Build with 0 warnings, lint and Prettier clean.

## Stage gate

| Gate | Result |
|---|---|
| 1 Warnings as errors, lint | Pass |
| 2 All tests, earlier stages included | Pass |
| 3 Acceptance criteria | Pass; the order parts of AC-CAT-09 cannot be tested until orders exist (Stage 07) |
| 4 Security checks, dependency audit | Pass with the recorded exception [SE-001](../security/SECURITY_EXCEPTIONS.md): 1 high and 17 moderate in build tools, 0 in production dependencies and NuGet |
| 5 Documentation and `openapi.yaml` match the code | Pass |
| 6 Owner review | Pass (DEC-072) |

Performance targets are not part of this gate. **The largest paint target is still not met** (PF-003); it is neither changed nor accepted by this closure.

## Open after closure (none blocks Stage 05)

| Item | Kind |
|---|---|
| SE-001 | Must be resolved or re-decided before any public deployment |
| PF-001 sign-in p95, PF-002 blocking time, PF-003 largest paint | Before public release |
| [Deferred verification](../testing/QUALITY_GATES.md#deferred-verification): native language review, screen reader, real devices, other browsers | Before public release |
| Linux runtime of the picture library never run | Before deployment |
| On a phone the filter sheet's "Show products" button needs a scroll | Cosmetic |
| The original "Dune dome lamp" has two views not tied to a colour | Original data, left as it is |
| [Security observations](STAGE_04_SECURITY_REPORT.md#observations-no-change-made) | Recorded |

## Next

Stage 05, inventory management: [plan](../implementation/STAGE_05_PLAN.md), not authorised for implementation.
