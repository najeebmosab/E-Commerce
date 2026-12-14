# Stage 04 defect register

Defects found while building and testing Stage 04. Mistakes in a test itself are listed only when they hid or imitated a product problem.

| ID | Found in | Severity | Defect | Fix | Verified by |
|---|---|---|---|---|---|
| S4-01 | Step 1 | High | Updates of categories answered with a wrapper object: a controller helper named `Ok` was hidden by `ControllerBase.Ok(object)` | Helpers renamed to `Respond`, `RespondCreated`, `RespondEmpty` | `CategoryTests` |
| S4-02 | Step 1 | Low | The domain reference test failed under coverage instrumentation, which adds `netstandard` | The test accepts it | Backend run with coverage |
| S4-03 | Step 5 | High | Concurrent catalog writes deadlocked under serializable isolation and answered 500 once the retries ran out (24 of 60 parallel requests) | One transaction-scoped catalog lock (`sp_getapplock`) instead of serializable isolation | `CatalogConcurrencyTests` |
| S4-04 | Step 7 | Medium | The largest picture of the product list loaded lazily, delaying the largest contentful paint | The pictures of the first row load eagerly | `storefront.spec.ts` (Angular warning NG0913 fails the test) |
| S4-05 | Step 12, visual review | Low | A product card read "From₪389.00", with no space | A margin after the word | Screenshots |
| S4-06 | Step 12, visual review | Low | Every filter field was marked "(optional)", which wrapped in the desktop side panel | The mark is off in the filter form | Screenshots; `forms.spec.ts` still checks the mark elsewhere |
| S4-07 | Step 12, visual review | Low | On a phone the edit button of a long row in the administrator's product list moves to a line of its own | The buttons of a card have their own column (2026-12-14) | `admin-products.spec.ts`, screenshots |
| S4-08 | Step 12, query-count check | Medium | The product lists took 6 SQL commands per request; the limit is 5 | The variant figures are read in the same command as the product | `QueryCountTests` |
| S4-09 | Step 12, production checks | Low | The product page's picture component was called `app-gallery`, which the check that keeps the development gallery out of the build reads as a leak | Renamed to `app-product-pictures`; the check is unchanged | `gallery-exclusion.spec.ts` |
| S4-10 | Demo catalog expansion | Medium | The storefront list allowed pages of 100 products; the contract and plan say 48. Only visible with more than 100 products, and the test asserted 100 | Separate storefront cap of 48; the administration list keeps 100; the test assertion corrected | `StorefrontTests`, `check-api.mjs` |
| S4-11 | Demo catalog expansion | Low | With 15 brands, price and availability were below the fold of the filters | They come first; six brands are listed, the rest on request | `product-filters.spec.ts`, screenshots |
| S4-12 | Demo catalog expansion | Low, open in `ECommerce_Dev` | Side, top and close-up views show for every colour | Generator fixed; correction of 176 rows prepared, **not applied** | `DemoPictureRepairTests`, rehearsal |
| S4-13 | Demo catalog expansion | Low, open in `ECommerce_Dev` | The floor shadow of some large items is cut at the edge | Generator fixed; 107 redrawn pictures staged, **not applied** | Old and new compared, rehearsal |
