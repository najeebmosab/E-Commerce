# Performance Audit: Running Record and Findings

Revision tested: `f8a45e8` plus the optimization commit that follows it (see `git log`). Environment: Windows 11 laptop, i5-8250U (4 cores, 8 threads), 7.9 GB RAM (1.0 to 2.3 GB free during runs), SQL Server 2025 (local, default instance). **API, SQL Server and the load generator all share those 4 cores.** Throwaway databases `ECommerce_Test_PerfAudit` (500 products, 1,500 variants) and `ECommerce_Test_PerfVolume` (same catalog plus 20,000 orders, 40,001 lines, 2,000 customers). `ECommerce_Dev` was never touched. Raw results: `docs/performance/raw/`. Charts: `docs/performance/charts/` (generated from the raw files by `tools/performance/make-charts.mjs`).

**No figure here is a production figure.** Nothing is claimed beyond what is listed as measured.

## 1. Rate-limit labelling (read this first)

| Label | Meaning | Runs |
|---|---|---|
| **RAW CAPACITY** | Per-address and per-endpoint rate limits raised through session environment variables (`RateLimiting__*`), so that a single-address load generator is not throttled | every throughput, stress, spike, soak, mixed, volume and race run below |
| **NORMAL LIMITS** | Shipped limits (300 requests/min per address, 1,200 for pictures) | `ratelimit-normal-1source.json` only |

With normal limits one address got 299 `200`s and 120,902 `429`s in 20 s: the limiter works as designed. **Multiple source addresses could not be simulated** on this Windows host (binding extra loopback source addresses fails, and adding addresses to the machine was out of scope), so independent-customer traffic under the normal limits is **NOT TESTED**. Raw-capacity figures must not be read as normal production capacity. Related deployment risk, already in `NEXT_TASKS.md`: behind a reverse proxy without forwarded-header handling, every visitor shares one address and therefore **one 300/min partition**.

## 2. Root cause of the 260-310 requests/s ceiling (B1)

Evidence chain:
1. Closed-loop ramp 10 to 800 users: throughput flat at 241-307 req/s from 25 users, latency linear in users (`read-ramp-1.json`). Generator CPU 2-3 %, event-loop delay ~22 ms: not generator-limited.
2. Performance counters at 100 users: machine 85-100 %, `sqlservr` 407-558 % (of 800), API 107-191 %. SQL Server work is the limit.
3. Per-request SQL cost from the plan cache (`sql-per-endpoint-before.txt`): a product-list request ran 7 commands, **13.4 ms CPU and 3,224 logical reads**.
4. Per statement: one statement, the per-product aggregate (`MIN/MAX/COUNT` plus an `EXISTS` per group over the stock table) took **7.0 ms CPU and 2,908 reads per call, about 70 % of the request**. Its cached plan scans the clustered variant table and spools the inventory index (1,333 estimated rows) instead of seeking the 24 requested products.
5. The earlier extra index `ProductVariants(ProductId, IsActive) INCLUDE (Price)` did not help (+5 % at most, `read-ramp-2-variant-index.json`, **kept as evidence, index dropped**): the cost was the aggregate-with-EXISTS plan shape, not the lookup by product.

## 3. Optimizations

### O1. Storefront list: variants as plain rows, aggregates in memory (kept)
`StorefrontService.SearchAsync`: replaced the in-database aggregate by one plain row per active variant (`Id`, `Price`, `HasStock`) and worked out cheapest, dearest, in-stock and default variant in memory. Same results; one more (cheap) command.

| Measure, product list, 200 sequential requests | Before | After |
|---|---|---|
| SQL CPU | 2,686 ms | 1,431 ms (**-47 %**) |
| Logical reads | 644,791 | 59,856 (**-91 %**) |

Under load, same mix, cache off, old and new builds alternated twice (`ab-*.json`, logging level held equal): 100 users **269/276 -> 326/364 req/s (about +25 %)**, 200 users 245/263 -> 352/312, 25 users 165/187 -> 242/261. p95 at 100 users 709/797 -> 729/515 ms (noisy). Kept: a real but moderate gain; filtered list and search still cost 3-5 ms CPU per query (not changed).
Side effect: the project's own query budget "a list takes at most 5 commands" is now **6** (`QueryCountTests.A_public_list_takes_at_most_six_commands`); still independent of page size.

### O2. Public catalog output cache (kept, bounded, evicted on writes)
`Middleware/CatalogCache.cs`, `[OutputCache]` on categories, brands, store, product list and product page only. 10 s lifetime (`Catalog:CacheSeconds`, 0 disables), 32 MB total, 512 KB per entry, key = path + whole query string + `Accept-Language`, concurrent misses for one key coalesce into one database call (framework lock), anonymous requests only (the output cache never stores a request with an `Authorization` header or a response that sets a cookie). Every successful non-GET under `/api/v1/admin`, `/api/v1/orders` or `/api/v1/payments` empties it. Pictures are not cached. The cart, quote and order services never read the cache.
Tests (`CatalogCacheTests`, 6, all pass): second read is served from cache; an administrator price change is visible at once; placing an order updates the stock a visitor sees at once; checkout charges the **database** price while the cache still shows the old one; languages are cached separately; a signed-in request is never stored or answered from cache.

| Catalog read ramp (RAW CAPACITY) | Before | After O1+O2 |
|---|---|---|
| 100 users: req/s, p95, p99 | 268, 837 ms, 1,113 ms | **5,620, 26 ms, 36 ms** |
| 800 users: req/s, p95 | 241, 5,749 ms | **5,529, 205 ms** (0 errors) |
| 3 generator processes, 450 users | n/a | **7,887 req/s** summed, API CPU 31 %: the API was **not** saturated; the shared laptop was |

**Caveats, stated plainly:** (a) the 5.5-7.9 k req/s figure is for a workload with about 570 distinct keys, so almost every request is a cache hit; (b) with **every key unique** (worst case, `read-diverse-keys-cache-on.json`) the ceiling is **370-410 req/s**, p95 515 ms at 100 users: the cache gives nothing there and only O1 helps; (c) under a write-heavy mix every order empties the cache, so the mixed run (100 users, about 4 orders/s) kept only **886-917 req/s**; (d) staleness window for changes that do not pass through the API (database edits, the background payment-expiry sweep) is up to 10 s on display only; (e) the 32 MB cache limit is set, but resident memory in the worst-case run still rose to 445 MB (the cache is bounded; the rest is the runtime's heap after unique-key churn, see soak).

## 4. Capacity classification (this laptop, RAW CAPACITY)

| Item | Result | Class |
|---|---|---|
| Max tested concurrent users with no errors | **1,000** (read mix, unique keys; 0 errors) | tested |
| Max users meeting a latency target (p95 <= 500 ms) | uncached unique keys: about **50** (p95 364 ms; 100 users 516 ms); cached repeating keys: **800 tested** (p95 205 ms), not the limit | hardware-limited (cache miss) / not reached (cache hit) |
| 800-user and 1,000-user runs | zero errors but p95 5.7 s and 6.2 s: **reached, not sustainable** | not acceptable as capacity |
| Max achieved HTTP throughput | 7,887 req/s (3 generators, cache hits) | **load-generator and shared-hardware limited**, API 31 % |
| Max sustainable HTTP throughput, uncached | about **300-400 req/s** | hardware-limited (SQL CPU) |
| Max sustainable HTTP throughput, mixed with orders | about **890-920 req/s** (100 users) | application/SQL-limited |
| Successful orders per second | **105-121 orders/s** in simultaneous bursts of 300 and 1,000 (all 201, no errors) with p95 1.8 s and 7.6 s; about 4 orders/s inside the mixed run | burst, not a sustained-rate measurement |
| Recovery after overload | immediate: p95 57-59 ms at 10 users right after 400 and 1,000 users | measured |
| Maximum verified volume | 20,000 orders, 40,001 lines, 2,000 customers, 500 products | tested |

## 5. Completed tests and results

| Test | Result |
|---|---|
| Baseline read ramp | done (`read-ramp-1`) |
| Throughput, A/B, cache ramp, multi-generator | done |
| Spike 10 -> 400 -> 10 -> 1000 -> 10 (unique keys) | 0 errors; p95 1.8 s at 400, 6.2 s at 1000; **recovers at once** (`spike-diverse-*`) |
| Stress / breaking point | **no breaking point found**: the API degrades by latency, not by errors, up to 1,000 users (memory guard 400 MB free); **no further load tried** because 1,000 simultaneous connections on a 1.7 GB-free machine is the safe limit. Breaking point **NOT REACHED** |
| Soak, read-only 9 min at 50 users | 16 steps, 271-307 req/s, no errors, memory flat (`soak-50vu-9min`) |
| Soak, mixed 30 min at 60 users, cache on | visitors **4.91 M requests, 0 errors, p95 about 21 ms**, about 2.7 k req/s; API working set 385 -> **196 MB and flat for the last 20 min**, private 285 -> 134 MB, handles 1,767 -> 1,103 (falling), threads 38 -> 32: **no leak seen**. **The signed-in part is only valid for roughly the first 15 minutes**: access tokens expired and the script does not refresh them, so 1.78 M customer/admin `401`s are **test-harness artefacts** and are excluded from conclusions. 3,391 `429` on the customer class came from a per-endpoint policy that my environment overrides did not cover |
| Mixed visitors/customers/admin, 100 users, 60 s | 886 req/s; customer cart p95 257 ms, quote 277 ms, place order p95 1.9 s; admin dashboard p95 1.9 s |
| Volume (20 k orders), mixed 100 users | 917 req/s; **admin dashboard p95 10.1 s** and customer order list p50 910 ms while it runs (PF-005 aggravated under load) |
| Oversell race | 150 customers, stock 40, every order sent twice: **exactly 40 orders**, 110 `out_of_stock`, 40 idempotent replays |
| Order bursts 300 and 1,000 | all created, stock exact |
| Coupon limit race | 60 customers, limit 10: **exactly 10 redemptions** (`RedeemedCount` 10) |
| Concurrent cancellation | 60 orders x 3 simultaneous cancels (2 customer, 1 administrator): **180 `200`, 60 cancelled, stock restored once each** |
| Reconciliation (33 rules) | **33/33 at 0** after oversell, bursts, soak, races (PerfAudit). On PerfVolume 5 rules report the synthetic bulk rows (R3 40,001 = exactly the generated lines, R4, R8b, R9, R10): the generator script writes no movements, history, invoices or charges; the 183 API orders add none |

## 6. NOT done (so not PASS)

- Normal-limit traffic from many independent addresses (cannot be simulated here).
- Breaking point; Windows memory-pressure/paging guard beyond the 250-400 MB free-memory abort (see section 8).
- Reservation expiry races (electronic payment expiry vs payment) and payment-webhook concurrency.
- Authentication under load (sign-in throughput was measured only in Stage 09: PF-001), refresh-token rotation under concurrency.
- Angular production build and Lighthouse **while the backend is under load**; no frontend source changed, so the Stage 09 Lighthouse figures stand unrepeated.
- Soak longer than 30 min; signed-in soak beyond the 15-min token life.
- Independent review by a separate reviewer: **only my own review** (section 7) was done.
- Scalability beyond one box: not measured. Horizontal scaling note: the output cache is per process, so several API instances each hold their own copy and the eviction on a write reaches **only the instance that handled it**; other instances serve up to 10 s stale display data. A shared cache (Redis) would need owner approval.

## 7. Review notes (own review, not independent)

- Security: shared cache stores anonymous GETs only; no cookie or Authorization responses; tested. Rate limiting runs before the cache, so hits are still counted. In Development, CORS headers could be cached for the first allowed origin (a single origin is configured; production serves same-origin).
- Business rules: stock and price at checkout are read from the database; tested.
- Cost: eviction on every order/admin write is coarse; under many orders the cache becomes a no-op (visible in the mixed run). Targeted eviction (by product tag) is a possible later step; not done because the list page depends on every product.
- Test-budget change (5 to 6 commands) is deliberate and recorded.
- One transient failure of `QueryCountTests` (a `500` during test seeding: a SQL error logged by the test host) occurred once in four full integration runs; three further full runs (427 tests) passed. Not reproduced; treated as a pre-existing seeding flake, **unconfirmed**.

## 8. Resource guards

Free-memory abort at 250 MB (generator) was too low for Windows plus two SQL Server instances: used 300-400 MB in later runs. The observed minimum free RAM was 1.5 GB in every run, so the guard never fired. Paging and disk guards were not implemented (disk free 68 GB). Recommended: also abort on committed memory above 90 %.

## 9. Recommended deployment resources and claims

- Test environment for a real capacity statement: a separate machine for the generator, the API on 4+ dedicated cores and SQL Server on its own host with at least 8 GB.
- Responsible claims for the portfolio: "On a 4-core laptop shared with the database and the load generator, the public catalog sustained about 300-400 uncached requests/s and thousands per second from a short-lived cache, with no errors and no overselling in concurrent order, coupon and cancellation races" (mark the hardware and the limits). Do **not** claim a user count, a production request rate or normal-limit capacity.

## 10. Open recommendations (need owner approval)

1. Cache the administrator dashboard summary privately (30-60 s) or precompute it: p95 10 s at 20 k orders under load.
2. Forwarded-header configuration before any proxy deployment (rate-limit partition).
3. A precomputed per-product price/stock aggregate (schema change) if uncached catalog throughput must exceed about 400 req/s.
4. Multi-instance deployments need a shared cache and shared eviction.

## Tools

`tools/performance/`: `load.mjs` (closed-loop, `--mix read|diverse`, `--sources`), `mixed.mjs`, `orders.mjs`, `races.mjs`, `profile-endpoints.sh` and the SQL helpers, `sample-process.sh`, `make-charts.mjs`. `sqlcmd` needs `-I -C -E`. The API must be started from `backend/src/ECommerce.Api`.

---

## 11. Round 2 — administration dashboard (revision after `1f0c553`)

**Environment:** same laptop, `ECommerce_Test_PerfVolume` (20,183 orders, 2,026 customers), relaxed rate limits (RAW), API, SQL Server and generator on one machine. Tool: `tools/performance/dash.mjs` (A administrators in a closed loop on `GET admin/dashboard`, V visitors reading the catalog with unique query strings). Raw: `raw/dash-*.json`.

**Root cause (measured per statement, 10 sequential requests, plan cache cleared):** one dashboard request = 11 SQL commands, ≈112 ms CPU. The three dominant ones are best sellers (43 ms CPU, 16.7k reads: aggregate over 40k order lines joined to 20k orders), low stock (27 ms, 17k reads: a name sub-query is evaluated per variant for the tie-break sort) and the recent-orders page (27 ms). The earlier "10 s p95" was queueing: with the CPU saturated, each request costs 112 ms of CPU, so a handful of concurrent administrators starves everything else.

| Configuration | Admins | Visitors | Dashboard p50 / p95 / p99 (ms) | Catalog rps / p95 (ms) |
|---|---|---|---|---|
| Before (no cache) | 1 | 0 | 106 / 143 / 172 | – |
| Before | 8 | 0 | 267 / 964 / 2,277 | – |
| Before | 4 | 40 | 1,671 / 2,232 / 2,304 | 397 / 155 |
| Visitors only (reference) | 0 | 40 | – | 459 / 147 |
| **After: 30 s private summary cache, single flight** | 8 | 0 | 7 / 11 / 16 | – |
| After | 4 | 40 | 14 / 36 / 55 | 378 / 216 |

(After-run catalog figures are slightly lower than "visitors only" because the closed-loop administrators now spin at ~210 req/s and take CPU; real administrators do not.)
Cache disabled but with the tested query shape unchanged: 1 admin p95 183 ms (noise vs 143), 8 admins p95 578 ms.

**Rejected experiment (kept as evidence):** rewriting best sellers as "cut-off query + second query" ran the 40k-line aggregate twice (39 ms each) and was *slower* overall (≈100 ms vs 43 ms); reverted. The aggregate itself reads only ~550 pages — it is CPU for the hash aggregate, so no index helps; the cost is paid once per cache lifetime instead.

**Change kept:** `DashboardSummaryCache` (in-process, ≤3 entries — one per supported language, `Dashboard:CacheSeconds`, default 30, 0 = off; single flight per language; only the administration controller can reach it, so no cross-user leakage). **Permitted staleness: ≤ 30 s** for the summary figures (orders, revenue, low stock, best sellers); orders, payments and refunds always read the database. Not invalidated by writes (a write-driven eviction would defeat it under order traffic). Test factory defaults it to 0; `DashboardCacheTests` cover staleness within the lifetime, exactness when off, and 401/403 for non-administrators. Regression: Dashboard, Authorization, QueryCount suites 39/39.

**Limit:** the target (P95 ≤ 500 ms) is met on a warm cache and for a single uncached administrator (≤183 ms); with 8 simultaneous *uncached* administrators it is 578 ms. A cold miss still costs ~112 ms CPU; reducing that further needs a pre-aggregated column/table (owner approval) — not done.

---

## 12. Round 2 — reverse proxy, rate-limit partition and authentication under load

**Forwarded headers (new, `Middleware/ForwardedHeadersSetup.cs`).** Before: no forwarded-header handling at all, so behind a proxy every visitor shared one rate-limit partition (300/min for the whole site). Now `ForwardedHeaders:KnownProxies` / `KnownNetworks` (comma list or array); nothing trusted by default, loopback not implicitly trusted, `ForwardLimit = 1`, first middleware in the pipeline. Live evidence on real Kestrel (`raw/forwarded-headers-live-check.txt`, limit 5/min): trusted proxy → 8 distinct clients get 8 partitions (8×200); untrusted caller → header ignored (5×200 then 429); a forged first hop cannot choose the partition. This is header-handling evidence from one machine, **not** a distributed load test; real multi-address traffic stays ENVIRONMENT_LIMITED (Windows cannot bind 127.0.0.x here). Caveat found while testing: `localhost` resolves to `::1`, so `KnownProxies=127.0.0.1` does not match an IPv6 loopback caller — list both when proxying over loopback.

**Authentication under load (`tools/performance/auth.mjs`, RAW limits, 8 concurrent workers, 15 s each, `raw/auth-raw-c8.json`):**

| Measurement | Result |
|---|---|
| Valid sign-in | 18.4/s, p50 437 ms, p95 470 ms, p99 480 ms, 276×200 |
| Invalid-password sign-in | 18.5/s, p50 434 ms, 278×401, no 5xx |
| Account after an invalid storm | the targeted account is locked (401 even with the right password); an untouched account signs in (200) |
| Refresh-rotation race (12 parallel refreshes, same cookie) | exactly 1 × 200, 11 × 409 |
| Reuse of the rotated cookie | 409 (inside the 10 s superseded window by design, `SessionPolicy.SupersededWindow`); the newest cookie still works (200) |
| After logout | refresh 401, old access token 401; tampered token 401 |
| Refresh chain (8 workers rotating their own cookies) | 658/s, p50 11 ms, p95 19 ms, 9,869×200 |

PF-001 conclusion: a sign-in costs ≈0.2 core-seconds (password hashing is deliberate; 4 shared cores give ~18 sign-ins/s). Not changed, and it must not be: the hashing strength is a security requirement. Sign-in is therefore the cheapest CPU-exhaustion target on the site; the 300/min and per-endpoint `Login` limiter is its protection (use normal limits in production). Informational: lockout means an attacker can lock a known account (standard trade-off). Not tested: permission change during an active session, concurrent token expiry in a browser.

---

## 13. Round 2 — sustained order throughput (open loop), endurance with token refresh, consistent volume data, cache race

**Environment/limits:** same laptop, `ECommerce_Test_PerfAudit`, RAW (all per-endpoint limits relaxed — the correct kebab-case names such as `place-order`; the earlier `PlaceOrder` spelling never applied). Tool `orders-openloop.mjs`: orders *arrive* at a fixed rate; each = add to cart + quote + place order, Cash on Delivery, unique idempotency keys, 30 s per level. Raw: `raw/orders-openloop-*.json`.

| Mode | Offered/s | Created/s | Place-order p95 | Flow p95 | Dropped by generator | Unexpected errors | Stable |
|---|---|---|---|---|---|---|---|
| spread over 150 variants | 1–60 | = offered | 21–31 ms | 37–79 ms | 0 | 0 | yes |
| spread | 100 | 99.8 | 124 ms | 274 ms | 0 | 0 | yes (p99 flow 668 ms) |
| spread | 150 | 143 | 952 ms | 1,979 ms | 94 (pool of 250 exhausted) | 0 | no |
| spread | 200 | 129 | 1,308 ms | 2,748 ms | 2,007 | 0 | no (saturated) |
| 3 hot variants | 20, 60 | = offered | 21–26 ms | 38–45 ms | 0 | 0 | yes |
| 3 hot variants | 100 | 85 | 2,708 ms | 4,002 ms | 345 | 0 | no |

**Classification:** maximum *sustained* (30 s per level) order rate meeting the checkout p95 ≤ 1 s target: **≈100/s spread, ≈60/s on hot variants** (hot rows serialise on the same stock rows); saturation near 130–145/s. The earlier 105–121/s was a burst figure and stays one. 30-second levels are not an endurance proof; hardware is shared with the generator; Cash on Delivery only (no payment gateway path). No business rejections or 5xx at any level. Reconciliation after all open-loop runs: see `raw/reconcile-perfaudit-after-openloop.txt`.

**Endurance with token refresh (`mixed.mjs` fixed: refresh before expiry, one refresh at a time per session, one retry after 401, seeded RNG):** 13 min, 30 VUs, access tokens live 10 min: 8 sessions → 8 refreshes, 0 failures, 0 retries after 401. 1.29 M visitor requests 100 % 200; admin 32,760 × 200 (dashboard p95 18.6 ms with the cache); 910 orders placed; customers 4,643 × 429 from a per-endpoint limit (by design, reported apart). This validates the harness' authentication lifecycle only; the 30/60/120-minute runs were **not** repeated.

**Cache invalidation race:** the public catalog cache key now carries a write-version read at request start (a read that began before a write can only store under the old key). `races-cache.mjs` (150 admin price changes, 16 background readers, 8 fresh reads after each): 0 stale reads — but the control build (tag eviction only) also showed 0, so this test did **not** discriminate; the guarantee rests on the key design. Maximum staleness otherwise = TTL (10 s) for writes the API does not see (background expiry sweep).

**Volume data:** `volume-consistency.sql` completes the synthetic orders (history, invoices, applied charges, stock-movement chains; stock raised only where a chain would dip below zero). PerfVolume (20,183 orders) now reconciles **33/33** (`raw/reconcile-perfvolume-after-consistency.txt`). Only 20k orders verified; the 100k/500k levels were not attempted.

**Also changed:** `StorefrontService.SearchAsync` no longer throws if a product loses its last active variant between its two queries (O1 review finding).
