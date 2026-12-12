# Stage 04 defect register

Defects found while building and testing Stage 04. Mistakes in a test itself are listed only when they hid or imitated a product problem.

| ID | Found in | Severity | Defect | Fix | Verified by |
|---|---|---|---|---|---|
| S4-01 | Step 1 | High | Updates of categories answered with a wrapper object: a controller helper named `Ok` was hidden by `ControllerBase.Ok(object)` | Helpers renamed to `Respond`, `RespondCreated`, `RespondEmpty` | `CategoryTests` |
| S4-02 | Step 1 | Low | The domain reference test failed under coverage instrumentation, which adds `netstandard` | The test accepts it | Backend run with coverage |
| S4-03 | Step 5 | High | Concurrent catalog writes deadlocked under serializable isolation and answered 500 once the retries ran out (24 of 60 parallel requests) | One transaction-scoped catalog lock (`sp_getapplock`) instead of serializable isolation | `CatalogConcurrencyTests` |
| S4-04 | Step 7 | Medium | The largest picture of the product list loaded lazily, delaying the largest contentful paint | The pictures of the first row load eagerly | `storefront.spec.ts` (Angular warning NG0913 fails the test) |
