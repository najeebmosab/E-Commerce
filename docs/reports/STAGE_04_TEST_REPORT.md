# Stage 04 test report

2026-12-12, revision `5236c28`, development laptop, SQL Server 2022.

## Results

| Suite | Passed | Failed | Skipped |
|---|---|---|---|
| Backend (unit, architecture, integration on real SQL Server) | 212 | 0 | 0 |
| Frontend unit and component | 168 | 0 | 0 |
| Browser, five batches (29 + 205 + 67 + 36 + 3) | 340 | 0 | 0 |
| Production-build checks | 7 | 0 | 0 |
| **Total** | **727** | **0** | **0** |

Also: build with warnings as errors, 0 warnings; lint and Prettier clean; the catalog concurrency tests passed 20 consecutive times.

`screenshots-stage-04` is left out of a plain run (it needs an empty catalog) and was run by itself; its three tests are the last batch.

**One relaxation of the browser tests:** Angular's warning NG0913 "picture much larger than shown" is let through for uploaded pictures only ([PF-004](PERFORMANCE_FINDINGS.md)). Every other console warning still fails a test.

## Coverage

First measurement (DV-03). Floors are judged in Stage 09.

| Area | Lines | Floor |
|---|---|---|
| Domain | 93.0% | 90% |
| Application | 100% | 80% |
| Frontend `core` | 92.1% | 70% |
| Frontend `shared` | 96.6% | 70% |
| For information: Api / Infrastructure / frontend features | 91.4% / 96.2% / 74.2% | none |

Backend figures merge the unit and integration runs and leave out migrations and generated code; taken on `c1bbde3`, whose backend is identical. Frontend figures count the files the unit tests load: the only `core` and `shared` files absent hold types; 19 files under `features` are absent and are exercised by the browser tests only.

## Acceptance criteria

| Criterion | Demonstrated by |
|---|---|
| AC-CAT-01 draft hidden, published visible | `Only_published_products_are_listed_searched_and_opened`; E2E-04 |
| AC-CAT-02 brands | `A_brand_in_use_stays_and_only_brands_with_published_products_are_public`; `admin-brands.spec.ts`; brand filter in `storefront.spec.ts` |
| AC-CAT-03 two category levels | `Categories_have_two_levels_and_a_third_is_refused`; `Each_filter_returns_what_matches_it` |
| AC-CAT-04 price and availability follow the variant | `storefront.spec.ts`; E2E-04 |
| AC-CAT-05 SKU unique in any case | `A_sku_is_unique_across_products_in_any_letter_case`; `admin-products.spec.ts` |
| AC-CAT-06 pictures | `ImageTests`; `admin-products.spec.ts` |
| AC-CAT-07 sibling variants unchanged | `Changing_one_variant_leaves_its_sibling_alone` |
| AC-CAT-08 search, filters, sorts, paging | `Each_sort_orders_and_pages_show_every_match_once`; `storefront.spec.ts` |
| AC-CAT-09 archived not found | `Only_published_products_are_listed_searched_and_opened`. "Cannot be bought" and past orders: **not testable until orders exist** (Stage 07) |
| T-CAT-01 | `The_primary_picture_moves_and_the_last_one_of_a_published_product_stays`; `A_published_product_keeps_an_active_variant_and_a_change_needs_the_version` |
| E2E-04 | `journey-catalog.spec.ts` |

## Quality gates

| Stage gate | Result |
|---|---|
| Warnings as errors, lint | Pass |
| All tests, earlier stages included | Pass |
| Acceptance criteria | Pass, except the order parts of AC-CAT-09 (no orders yet) |
| Security checks, dependency audit | Pass with the recorded exception SE-001 ([report](STAGE_04_SECURITY_REPORT.md)) |
| Documentation and `openapi.yaml` match | Pass |
| Owner review | Given 2026-12-14 ([closure](STAGE_04_CLOSURE_REPORT.md)) |

Performance targets: see the [findings](PERFORMANCE_FINDINGS.md); **LCP is not met** (PF-003).

## Not verified

Linux runtime (the Linux native library is in the `linux-x64` publish output but was never run); real devices; browsers other than Chromium; screen reader; native-speaker review of Arabic and Hebrew; the performance targets on a deployment environment.
