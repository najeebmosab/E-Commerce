# Stage 09 Performance Report

Stage 09 is **implemented and awaiting owner review**; it is not closed. Measured on 2026-12-19 on application revision `a5e2883` (R), on the development laptop (i5-8250U, four threads, 8 GB) with other desktop programs open. **None of these is a production figure.** Targets are unchanged and are the ones in [`QUALITY_GATES.md`](../testing/QUALITY_GATES.md#performance-targets).

## Method

- Throwaway database `ECommerce_Test_Perf09`: `catalog-data.sql` (500 products, 1,500 variants) and `dashboard-data.sql` (2,000 customers, 20,000 orders, 40,001 lines, 6,000 payment attempts). Both scripts refuse any database not named `ECommerce_Test_%`. The database was dropped afterwards; `ECommerce_Dev` was not used.
- Release build of the API, 20 warm-up requests, then 200 requests; **one at a time** and **ten at a time**; p50 and p95. **Three runs** each.
- Lighthouse 12.8.2, default mobile profile (simulated slow 4G, 4× CPU), cold cache, three runs per page, production frontend build behind a local gzip server (`tools/performance/serve.mjs`), Playwright's Chromium. Lighthouse ran from a temporary folder and is not a project dependency.
- Added `tools/performance/measure-signin.mjs`, and a `CONCURRENCY` option on `measure-dashboard.mjs`.

## Summary

| ID | Target | Stage 09 result | State |
|---|---|---|---|
| PF-001 sign-in p95, 10 concurrent | ≤ 800 ms | **749, 758, 653 ms** (Release, three runs); 180–206 ms one at a time | **Met in this run, with a thin margin.** Earlier stages measured 898, 1020, 794 ms. Not yet re-measured on the deployment CPU |
| PF-002 Total Blocking Time | ≤ 300 ms | Home **510** (380–518), product list **375** (315–454), product detail 246 (236–288), sign-in 73, register 80 | **Unmet on the home page and the product list**; met on the others. This is **worse than Stage 04** (list 136–158 ms, detail 37–120 ms) |
| PF-003 LCP, product list and detail | ≤ 2.5 s | List **5.2 s**, detail **4.3 s** (medians); home 5.2 s; sign-in 4.4 s; register 4.2 s | **Unmet. Documented portfolio limitation** (owner decision) |
| PF-004 picture size | no own target | The list requests `?w=320` copies, the detail page `?w=800`; the browser test that checks the size passes | **Still resolved** |
| PF-005 dashboard summary p95, 10 concurrent | ≤ 500 ms | Release **735, 1273, 550 ms**; Debug 713 and 624 ms; **one at a time 101–111 ms (p50) and 108–178 ms (p95)** | **Unmet at ten at once; met one at a time.** Open, accepted as non-blocking since Stage 08 (DEC-090) |

PF-004 is the picture size and the dashboard is PF-005, after the Stage 09 rename (the Stage 08 documents were corrected).

## PF-001 Sign-in

Each of the 210,000-iteration PBKDF2 verifications is CPU-bound; ten at once queue on four threads.

| Load | p50 ms | p95 ms | max ms |
|---|---|---|---|
| 1 at a time, runs 1–3 | 158, 157, 158 | 206, 180, 189 | 245, 232, 226 |
| 10 at a time, runs 1–3 | 563, 566, 547 | **749, 758, 653** | 944, 1105, 846 |

All three runs are under 800 ms, with 42 to 147 ms to spare. Earlier stages failed the same target by 100 to 220 ms on the same laptop, so the margin is within the run-to-run noise of this machine (other programs were open) and should not be read as a fix: the hashing cost was not changed and must not be (DEC-057). **Re-measure on the deployment environment.**

## PF-002 Blocking time and PF-003 Largest Contentful Paint

Lighthouse, three runs per page.

| Page | TBT runs (ms) | TBT median | FCP median | LCP median (runs) | Layout shift | Score |
|---|---|---|---|---|---|---|
| `/` | 518, 380, 510 | **510** | 3.96 s | **5.15 s** (5.27, 5.07, 5.15) | 0.080, 0.001, 0.001 | 55–63 |
| `/products` | 454, 375, 315 | **375** | 3.80 s | **5.22 s** (5.55, 5.22, 5.21) | 0.001–0.000 | 59–65 |
| `/products/product-250` | 236, 288, 246 | 246 | 3.73 s | **4.33 s** (4.35, 4.33, 4.28) | 0.000 | 71–73 |
| `/sign-in` | 72, 73, 202 | 73 | 3.61 s | 4.39 s | 0.000 | 73–77 |
| `/register` | 66, 83, 80 | 80 | 3.63 s | 4.23 s | 0.000 | 77 |

Machine speed index (Lighthouse's `benchmarkIndex`) was 1,403 to 1,512 on 14 of 15 runs (one run, the first home-page run, 1,146), within the range seen in earlier stages (598 to 1,480), so the machine was not unusually slow.

**What the traces show.** On the product list and the home page the long tasks after first paint (258 to 342 ms each, at about 4.4 to 5.4 s) are all in the shared framework chunk (`chunk-2SI2NYN2.js`), whose script evaluation is 840 to 900 ms; "Style & Layout" is a further 560 to 770 ms. That is Angular start-up and first render of the real home page and the 500-product list on a CPU slowed four times. Initial JavaScript transferred is 161 kB on the list (all scripts, including lazy chunks the page needs). **No code was changed to address it.**

**Compared with Stage 04, the list moved from about 4.4 s to 5.2 s LCP and from about 150 ms to 375 ms TBT.** The causes were not isolated in this stage: the application has since gained the cart, checkout, account and administration code (the initial bundle grew from 394 to 417 kB raw), the home page is now the real one rather than a temporary screen, and the largest element on these pages is now the first product picture rather than text. The comparison is between runs weeks apart on a noisy machine, so the size of the change is uncertain; its direction is consistent across all three runs of each page.

### Classification

- **PF-003 (owner decision 2026-12-19):** the roughly 4 s LCP is accepted as a **documented portfolio limitation**. The 2.5 s target is **kept** in the historical record and the result is classified as an **unmet target**, not as met or waived. No server-side rendering, hydration or architecture change was introduced. The only option likely to reach 2.5 s is server-side rendering or prerendering; that is a later, separate owner decision.
- **PF-002:** unmet on `/` and `/products`. It is the same cause as PF-003 (client-side start-up cost) and the same remedy would address it. **This is not covered by the owner's PF-003 decision and needs its own decision** (listed in the readiness report): accept as a limitation of the client-rendered design, or investigate the regression since Stage 04 before public deployment.
- Neither blocks a portfolio implementation closure; both are **before-public-deployment** items to be re-measured on the real host.

## PF-004 Picture size

The performance data set uses one demo picture for all products, so byte totals are not comparable with Stage 04's 171 KB figure (not re-measured here as a byte total). What was checked: the list page requests `?w=320` copies and the detail page `?w=800`, as designed; the Chromium browser test "a large upload reaches a phone in the size its card needs" passes in the full run. Observation: in WebKit the product page chose the base address instead of `?w=480` (a different `srcset` choice, see the test report).

## PF-005 Dashboard (20,000 orders)

| Request | Release, 10 at a time, p50 / p95 (3 runs) | Release, one at a time, p50 / p95 |
|---|---|---|
| `GET /admin/dashboard` | 388/735, 325/1273, 307/550 | 102/158, 101/108, 101/178 |
| `GET /admin/dashboard/sales?days=7` | 35/50, 31/52, 31/43 | 10/12, 10/18, 10/11 |
| `GET /admin/dashboard/sales?days=30` | 65/111, 57/85, 58/76 | 16/28, 16/20, 16/20 |
| `GET /admin/customers` (first page / search) | 19/31, 17/25, 17/25 / 47/83, 47/88, 55/79 | |
| `GET /admin/activity-log` | 14/20, 12/17, 12/19 | |
| `GET /admin/settings` | 9/15, 9/14, 9/11 | |

Debug build, summary only: 10 at a time 713 and 624 ms (p95), one at a time 131 and 210 ms. Stage 08 measured 666 ms (Debug) and 600 ms (Release) at ten at once and about 120 ms one at a time, so the result is unchanged within noise. The summary scans the 20,000 orders and the single-user case is about a fifth of the target. **No index or cache change was made**: that needs evidence from a real workload and the owner's approval, and one administrator seldom sends ten simultaneous dashboard requests. Stays open, accepted as non-blocking.

The figures equal the same SQL run directly: gross 5,481,220.00, refunded 187,040.00, net 5,294,180.00, 17,882 counted orders, 2,000 customers.

## Other read endpoints (500 products)

Release, ten at a time, p95 over three runs (all within the 500 ms read target):

| Request | p50 range ms | p95 range ms |
|---|---|---|
| Categories, brands, store | 8–22 | 12–57 |
| Product list: first page, last page, filtered, by name, search | 52–105 | 82–152 |
| Product detail | 15–19 | 21–28 |
| Picture | 7–10 | 12–18 |
| Administration: product list, SKU search, product, categories, brands | 9–77 | 13–129 |

The slowest p95 is 152 ms. SQL statement timing was not re-measured; the query-count tests (a list takes at most five commands) pass.

## Bundle

Initial JavaScript 417.18 kB raw, **103.84 kB transferred** (target 300 kB). No component gallery in the production build (7 of 7 production-build checks pass). Shoppers download no administration code.

## What must be measured again before public deployment

PF-001, PF-002 and PF-003 on the deployment environment (CPU, compression, caching, network path), per DEC-057 and DEC-058, and PF-005 with the real data volume.
