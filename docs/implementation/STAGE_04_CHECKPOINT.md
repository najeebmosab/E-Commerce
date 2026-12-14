# Stage 04 Implementation Checkpoint

Stage 04, catalog management (DEC-064 to DEC-068). Updated after each step. **Stage 04 was closed on 2026-12-14** (DEC-072).

## Steps

| Step | State | Commit | Checks at that commit |
|---|---|---|---|
| 0 Preparation | Done | 6db345c | Build 0 warnings; backend 142/142, also with coverage; unit 165/165; NuGet audit: none; npm audit unchanged (18: SE-001 and 17 moderate) |
| 1 Categories | Done | 6bd8aac | Backend 149/149; unit 165/165; lint, Prettier, build; browser: categories 9/9, shells pass |
| 2 Brands | Done | 4de21f3 | Backend 151/151; unit 165/165; lint; browser: brands and shells 18/18 |
| 3 Products and lifecycle | Done | 117f0f3 | Backend 165/165; unit 165/165; lint; browser: products, brands, shells 23/23 |
| 4 Variants and SKUs | Done | 259d083 | Backend 176/176; unit 165/165; lint; browser: products 6/6 |
| 5 Image upload and processing | Done | cc81f0f | Backend 191/191; unit 165/165; lint; browser: products 8/8 including a real 6 MB upload. Linux not verified |
| 6 Public catalog listing | Done | 1e9a88e | Backend 205/205; unit 166/166; lint; browser: storefront, shells, translations, reflow 60/60 |
| 7 Product details | Done | 0a9e820 | Unit 166/166; lint; browser: storefront and translations 26/26 |
| 8 Search, filter, sort, paging | Done | 8f00a6a | Unit 168/168; lint; browser: storefront 7/7 |
| 9 Administration product list | Done | d719702 | Backend 206/206; unit 168/168; lint; browser: administration 18/18 |
| 10 Localization and validation | Done | 55aa964 | Keys and placeholders equal in en/ar/he; every catalog failure code has a message; browser: ar and he at 320 px, dark, 2/2 |
| 11 Development seed data | Done | 948eaff | Backend 207/207; `seed-demo` run on ECommerce_Dev (empty catalog): 10/5/9 added, second run changed nothing |
| 12 Testing and final verification | Done | 5236c28 (tested) | Backend 212, unit 168, browser 340, production 7, none failed or skipped; [test report](../reports/STAGE_04_TEST_REPORT.md) |
| 13 Corrections before closure (2026-12-14) | Done | 5d83dff | Backend 215, unit 174, browser 341, production 7; [report](../reports/STAGE_04_CORRECTIONS_REPORT.md) |
| 14 Picture repair applied, media limit, closure | Done | c62a1de | Backend 216, focused browser 22; [closure](../reports/STAGE_04_CLOSURE_REPORT.md) |

The full browser suite runs on the final revision (step 12); each step runs the specs it touches.

## Notes

- `Microsoft.Extensions.DependencyInjection.Abstractions` stayed at 10.0.12: restore did not need 10.0.16.
- Adding the npm package with npm 11.6.2 dropped two optional entries (`@emnapi/core`, `@emnapi/runtime`) from the lock file; they were put back, so the change only adds.
- Coverage instrumentation adds a `netstandard` reference to the Domain assembly; the architecture test accepts that base library facade.
