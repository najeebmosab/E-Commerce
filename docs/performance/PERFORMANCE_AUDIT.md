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

---

## 14. Round 3 (2026-12-20): review, concurrency, frontend, multi-instance

Source revision of the items below: local `main`, commits after `be6b43f` (see `git log`). Nothing pushed. Measurements are from the same shared 4-core laptop as before. Items are marked with the verdict vocabulary of the assignment.

### 14.1 Resource guards and target checks (PASS)

New `tools/performance/guard.mjs`, used by every load, race, auth, dashboard, open-loop and multi-instance tool:

- `requireLocalTarget`: only `localhost` or `127.0.0.1`.
- `verifyTestDatabase`: needs `--db` or `PERF_DB` naming an `ECommerce_Test_*` database; the number of published products the API reports must equal the number in that database and must differ from `ECommerce_Dev`. **Limit (stated by the independent reviewer, accepted):** two test databases with the same catalog cannot be told apart by this check, and it is a heuristic, not a handshake. Verified: `PERF_DB=ECommerce_Dev` is refused.
- `ResourceGuard`: samples free RAM, committed memory %, paging file %, free disk every 5 s; aborts the run when free RAM is under the limit, committed memory reaches 90 %, the paging file 85 % or free disk is under 5 GB. The summary is stored in each result file (`resources`). On this machine the maxima seen were committed 47–52 %, paging under 1 %.
- `sample-system.mjs`: API working set, private bytes, handles, threads, CPU seconds, SQL Server memory, committed %, paging %, free RAM, free disk, database size, open sessions every 20 s (used by the soaks). GC counts are not collected (no `dotnet-counters`).

### 14.2 Independent review of Rounds 1 and 2 (separate reviewer agent, read-only)

No critical or high findings. Findings and what was done:

| # | Finding | Action |
|---|---|---|
| M1 | The cache version was bumped only after the write's pipeline unwound, so a client reading the instant it got the write's response could still hit the old key | **Fixed.** The version is also bumped in `OnStarting` (before the first byte) as well as after |
| M2 | The eviction path list missed `POST /api/v1/sim-gateway/...` (a payment completion that can restore stock) | **Fixed** (`IsCatalogWrite`) |
| M3 | The dashboard cache has no write-driven invalidation | **Accepted by the owner** (30 s); documented in DEC-105 |
| L1 | Unbounded cache key space (query string and raw `Accept-Language`) | Accepted: bounded by `SizeLimit` and the rate limiter; not changed |
| L2 | Dashboard load uses the first caller's cancellation token | Accepted: a cancelled load is not cached and the next caller loads |
| L3 | Dashboard `Value` and `ExpiresAt` read separately | **Fixed**: one immutable entry |
| L4 | `KnownNetworks` accepted `/0` and threw unhelpful errors | **Fixed**: a prefix under 1 or a bad CIDR stops start-up with a clear message |
| L5 | Only two tools checked the database | **Fixed** (see 14.1) |
| L7 | The open-loop generator silently re-signs-in on a 401 | Noted; the pool is closed-loop, so `generatorDropped` measures pool exhaustion, not application refusal |

Verified by the reviewer by reading: **the dashboard summary does not depend on the caller.** There is one `Admin` role, no per-administrator scope; the summary is built from the language only; `ICurrentUser` appears only on write paths; every administrator receives the same body, so one cache entry per language is correct. Not verified by the reviewer: nothing was run.

### 14.3 Deterministic cache-race regression test (PASS, discriminating)

`CatalogCacheRaceTests`: a global action filter parks a product read after it has read the old price, a price change is made through the administration, the read is released (it stores its old answer), and the next reader must see the new price. **Against the corrected build it passes. With the version removed from the cache key it fails** (`Expected: 25, Actual: 10.00`), which is the discrimination the live race test lacked.

### 14.4 Payment, expiry, cancellation and notification concurrency (PASS, in-process against SQL Server)

`PaymentConcurrencyTests` (6) and `SessionConcurrencyTests` (2), all passing; each racing test ends with the 33-rule reconciliation helper (`AssertConsistentAsync`):

- payment, customer cancel and the expiry sweep at once, 16 rounds (half inside the window, half just past it);
- 8 sweep workers at once over 12 expired orders: each ended once (12 audit entries), coupon use returned;
- the same notification (same event id) 12 times at once: applied once, one invoice; one transaction under 12 different event ids: charged once, nothing flagged for refund;
- payment-session retries: one key gives one session; fresh keys never break the order;
- 14 buyers over two variants with a coupon limited to 5 and mixed COD/electronic payment: no negative stock, redemptions equal the orders that carry the coupon, never above 5;
- logout with 40 requests and refreshes in flight: no server error, session closed, every rotated cookie refused afterwards; deactivation while requests are in flight.

Existing sequential tests already cover duplicate and replayed webhooks, signatures, timestamps, late payment after cancellation and after expiry. **Not applicable:** a real provider (the sandbox is the only one), role changes during a session (the product has a single fixed role per account; deactivation is the only permission change and ends sessions at the next request, tested).

These run in-process with a real SQL Server rather than as a load test; they establish correctness, not throughput.

### 14.5 Multi-instance assessment (PASS for correctness, with the stated staleness)

Two API processes (`localhost:5090` and `:5091`) on one database with one signing key; `tools/performance/multi-instance.mjs`; raw: `raw/multi-instance.json`.

| Check | Result |
|---|---|
| Access token issued by A used on B | 200 |
| Refresh cookie issued by A refreshed on B, then the old cookie on A | 200, then **409** (superseded, no revocation); the new cookie from B works on A |
| Oversell: stock 25, 60 buyers split across both instances | **exactly 25 orders**, 35 `out_of_stock`, stock 0 |
| Coupon limited to 10, 40 buyers split across both instances | **exactly 10 orders**, 30 `coupon_unavailable`, 10 redeemed in the database |
| Price changed on A: when does B show it? | A at once; **B after 9.8 s** (the 10 s cache lifetime) |
| Reconciliation afterwards | 33/33 (`raw/reconcile-perfaudit-after-multiinstance.txt`) |

Business correctness holds because stock, coupons and orders are decided by the database, not by process memory. Process-local state: the public catalog cache (a change on one instance reaches the others only when the 10 s lifetime ends), the dashboard cache (30 s), the rate limiters (each instance counts its own clients, so the effective limit is multiplied by the number of instances). Background workers (expiry sweep, e-mail outbox) run in every instance; the 8-way concurrent sweep test shows that this is safe for expiry. **Not tested:** the e-mail outbox with two workers on a shared outbox, a real load balancer, rate limiting behind a proxy with several real client addresses (ENVIRONMENT_LIMITED).

### 14.6 Angular production-build performance (PF-002, PF-003) (PARTIAL)

Method: production build (`ng build`), served with gzip by `tools/performance/serve.mjs` (now also able to forward to the plain-http perf API), Lighthouse 12.8.2 through the new `tools/performance/lh.mjs`, Playwright's Chromium, cold cache, 3 runs per page, medians. Two profiles: **mobile** (Lighthouse mobile: simulated slow 4G, 4x CPU slowdown; the profile of the original PF-002 and PF-003 targets) and **desktop** (Lighthouse desktop preset: 40 ms, 10 Mbps, no CPU slowdown). Backend idle, 500-product perf catalog. Raw: `raw/lh-before-products-mobile.json`, `raw/lh-after2-*.json`.

**Findings and changes**

| Finding | Evidence | Change |
|---|---|---|
| **Layout shift on the product list at desktop width: CLS 0.698** (not seen before: the Stage 09 runs were mobile) | Lighthouse `layout-shifts`: `.results` moved 0.697. On desktop the page is a two-column grid; the filter column was created only after the categories and brands arrived, so the results jumped from column 1 to column 2 | `.results { grid-column: 2 }` on desktop, so the column is reserved. **CLS 0.698 to 0.001** (3 runs). RTL is unaffected (logical grid) |
| Every first visit asked the server to restore a session (`POST /auth/refresh`) before the first render, also for visitors who never signed in | Waterfall: refresh at 240-294 ms before the first route chunk request; it also counts against the 30-per-minute refresh limit of the visitor's address | A browser that never signed in here (no `session-hint` in local storage; the hint holds no credential) skips the request: `AuthService.restore()`. A browser with the hint, or with blocked storage, asks as before. Unit tests added. **Cannot be shown to move LCP in the simulation** (3.86 s before, 3.9 s after on the list); TBT median 504 to 288 ms on the list (runs 501/362/512 now; 614/504/341 before), which is inside this machine's run-to-run noise (about +-100 ms) and is **not claimed as an improvement** |
| Initial JavaScript is almost entirely the framework | Bundle analysis of the 12 initial files, 302 kB raw / 104 kB gzip: Angular core 131, router 77, common 26, rxjs 23, platform-browser 13, ngx-translate 12; the application's own initial code is about 17 kB | No change possible without removing framework features |

**Results after the changes** (medians of 3 runs; targets: LCP <= 2.5 s, CLS <= 0.1, TBT <= 200 ms)

| Page | Profile | LCP | FCP | TBT | CLS | Score | Verdict |
|---|---|---|---|---|---|---|---|
| `/` | desktop | 1.11 s | 0.81 s | 20 ms | 0.041 | 97 | **PASS** |
| `/products` | desktop | 1.05 s | 0.83 s | 17 ms | 0.001 | 98 | **PASS** |
| `/products/product-250` | desktop | 1.10 s | 0.86 s | 0 ms | 0.057 | 97 | **PASS** |
| `/sign-in` | desktop | 0.92 s | 0.80 s | 0 ms | 0.020 | 98 | **PASS** |
| `/` | mobile (4x CPU, slow 4G) | 4.70 s | 3.05 s | 340 ms | 0.020 | 69 | **FAIL** LCP and TBT |
| `/products` | mobile | 4.28 s | 3.23 s | 288 ms | 0.000 | 73 | **FAIL** LCP and TBT |
| `/products/product-250` | mobile | 4.32 s | 3.78 s | 226 ms | 0.062 | 72 | **FAIL** LCP, TBT near |
| `/sign-in` | mobile | 4.18 s | 3.56 s | 87 ms | 0.000 | 78 | LCP **FAIL**, TBT pass |

The mobile LCP element on the list is the page heading (text), not a picture: FCP is 2.9-3.8 s because the first paint waits for the framework to start (script evaluation of the 86 kB shared chunk is about 1 s under the 4x slowdown), then the lazy route chunk, the translation files, and the first render. No picture, font or API call is on that path. Only server-side rendering or pre-rendering would move it materially; that is a larger change that the owner has kept optional, so **PF-003 remains an owner-accepted documented limitation (target kept) and PF-002 remains unmet on mobile emulation for the home page and the list**. Not measured here: the administration routes (they need a signed-in session; Lighthouse's cold run cannot sign in), browser memory, controlled interaction latency, a backend under load, real devices. **NOT_TESTED** for those.

### 14.7 Defects found in Round 3 (all fixed, each with a test)

| ID | Defect | How found | Fix | Test |
|---|---|---|---|---|
| R3-01 | **Duplicate order e-mails with several instances (or several sweeps).** The outbox sweep read the pending rows and wrote them without claiming them. With 8 sweeps at once every message was written **8 times** | Multi-instance review of the background workers, then a failing test | Each message is taken first with a conditional update that moves its next-attempt time two minutes ahead (no new column, no schema change); only the sweep whose update changed a row writes it; a sweep that stops is retried when the lease ends | `OutboxConcurrencyTests` fails before (Expected 1, Actual 8) and passes after; the existing `OrderEmailTests` still pass |
| R3-02 | **A client that gave up produced a logged "Unhandled exception" and a 500.** A request cancelled by the client (closed page, timeout) ended in the global handler as an error: 76 error log entries and 42 visitor 500s in the first 30-minute run, all `OperationCanceledException` or the SQL "severe error" that a cancelled command raises, all on requests the load tool had abandoned | The soak's 500s, traced to the log | When the request was aborted the handler logs at debug, answers 499 (never read) and no longer counts a server error | `GlobalExceptionHandlerTests` (a real failure is still a logged 500) |
| R3-03 | **The product list column jumped sideways at desktop width** (CLS 0.698) | Lighthouse desktop run | See 14.6 | Lighthouse before and after |
| R3-04 | **Test isolation:** `A_quote_changes_nothing` compared the count of all orders in a database that other tests write to at the same time: the "transient failure" of the earlier rounds. It passed alone 3 of 3 and failed once in a full run (59 against 60) | Re-run of the failing test alone and reading its assertion | Counts only the customer's own orders | The class and the new concurrency classes pass in the full run |

The remaining reasons of the first run's 500s are not hidden: they were **requests that the generator abandoned after 15 s**, which means the server was slow to answer at those moments (92 visitor, 107 customer and 22 administrator time-outs among 3 million requests, concentrated in a few minutes). The second 30-minute run (14.9) carries a probe, the generator's own event-loop delay and time stamps for every incident to say whether they are server stalls or generator stalls.

### 14.8 Security and dependency review (PARTIAL)

| Check | Result |
|---|---|
| .NET packages (`dotnet list package --vulnerable --include-transitive`, six projects) | **None vulnerable** |
| `e2e` npm packages (`npm audit`, with and without dev) | **0 vulnerabilities** |
| `frontend` npm packages, production only | 1 moderate: `semver` 7.7.4 (GHSA-rfgr-cjwv-66j6, ReDoS in range parsing) reached through `@angular/localize` -> `@angular/compiler-cli`, build tooling, **not in the browser bundle**. `npm update semver` does not move it (the fix needs the parent packages to change); not forced |
| `frontend`, all | 19 (18 moderate, 1 high). The high one is SE-001 (`tar` 7.5.24 through `@angular/cli`, development only). Newest `tar` is 8.1.10; every 7.x is affected and `@angular/cli` 21, `pacote` 21 and `node-gyp` 12 still require 7. **SE-001 stays open** (owner exception DEC-055; a deployment blocker until resolved or re-assessed). `npm audit fix` would only add platform packages |
| Cache isolation | Reviewed independently: the public catalog cache never stores a request with an Authorization header or a response that sets a cookie (tested); the dashboard cache is keyed by language only and its content does not depend on the caller (single `Admin` role, no per-administrator scope) |
| Forwarded headers | Nothing trusted by default, one hop, `/0` networks refused, bad values stop start-up; live check in section 12 |
| Rate limiting | Per-address partitions; with several instances each instance counts on its own, so the effective limit is multiplied by the number of instances. Behind a proxy without the trusted-proxy setting, every visitor shares one partition (the setting is documented) |
| Account lock-out | By design 5 failed sign-ins lock the targeted account for 15 minutes; this lets anyone who knows an address lock that customer out (a denial of service on one account) in exchange for blocking password guessing. Verified under load (section 12): the target locks, other accounts do not. Left as is; password-hashing strength unchanged (PF-001) |
| Sensitive logging | `The_secret_never_appears_in_logs_or_responses`, audit details hold no password, token or hash (reconciliation rule R16c) |
| Sandbox payments and development endpoints | The sandbox is off outside development (existing tests); the load tools refuse non-local targets and non-test databases |
| Not reviewed | A full external penetration test; production host configuration (none exists); TLS and HSTS on a real host; secrets management on a host |

### 14.9 Mixed soak, 30 minutes (PARTIAL: 30 min done; 60 and 120 min NOT RUN)

Three attempts, all kept:

| Run | Result |
|---|---|
| `soak30` | Completed, **invalid for checkout**: the ordered variant ran out of stock after a few minutes (my set-up error), so about 85,000 cart and quote calls answered 409 `out_of_stock`. Its read and administrator parts are valid; it also exposed the stalls below |
| `soak30b` | **Stopped by the harness at about 25 minutes** because the machine was critically short of memory (other programs were open); no result file; resource CSV only. Not counted |
| `soak30c` (valid) | 1,811 s, 60 virtual users (42 visitors, 15 customers, 3 administrators), seed 32, relaxed rate limits (`RateLimiting:Policies:*` = 100,000,000), 20,183+ orders in the database, **636 requests/s**, API CPU 18 % of the machine, free RAM minimum 907 MB, committed memory maximum 53.5 %, paging maximum 1.3 %. A restock task added stock every 15 s (117 restocks) so checkout stayed valid |

`soak30c` outcomes: visitors 1,036,546 requests: 1,036,502 x 200, **14 x 500, 30 time-outs**; customers 102,871: 97,959 x 200, **4,890 orders created (201)**, 22 time-outs, no 4xx and **no 429**; administrators 11,943: 11,937 x 200, 6 time-outs. Token lifecycle: 48 refreshes, 0 failures, 0 retried 401s, 0 still-unauthorised: authentication stayed valid for 30 minutes (three token lifetimes). Per-endpoint p50/p95/p99 (ms): list 6/234/420, detail 7/232/385, search 134/362/632, store 3/14/27, add to cart 149/365/566, quote 73/161/249, **place order 410/1,067/1,568**, **my orders 515/1,694/8,220**, dashboard 17/68/1,985, admin products 176/527/877, **admin orders 705/1,998/9,521**.

Resource trends (5-minute averages, `raw/soak30c-resources.csv`): API working set 272, 281, 282, 280, 271, 274, 275 MB; private bytes 154 to 175 MB; handles 1,202 rising to 1,360 then 1,319; threads 30-36; SQL Server working set 285 to 320 MB; database size constant at 272 MB (no file growth during the run); SQL sessions 57-62 (pool, no leak). **No memory, handle or thread leak is visible in 30 minutes; the working set is flat after warm-up.** GC counts were not collected.

**Not clean: server-wide stalls.** A probe asking for an uncached catalog page twice a second saw 29 requests over 5 s and a worst case of 14.6 s, clustered at second 488 (and at second 20). The generator's own event-loop delay maximum was 81 ms, so these are **server stalls, not generator stalls**. API CPU dropped during the stall, so the server was waiting, not computing. Cause found in SQL Server: `RESOURCE_SEMAPHORE` (memory-grant) waits totalling 95,494 s over 242,607 tasks, maximum single wait 262 s. The query with the largest grant was the **administrator order list: up to 387 MB per execution** (average 331 MB, 3,665 executions), followed by the customer order list (about 31 MB, 14,522 executions). Both sorted wide finished rows. A few concurrent executions use all the memory SQL Server will grant on this machine and every other query that needs memory waits behind them; the waiting requests were the 15-second time-outs and 500s (`TaskCanceledException` once the generator gave up).

**Fix (R3-05, no schema change):** both lists now choose the page on the narrow key (ids sorted by placed time) and then read those rows. Memory grants: administrator list **387 MB to about 51 MB** at the maximum, order detail reads about 26 MB. Measured again in a 180-second run of the same workload (`raw/ordersfix-mixed180.json`): **0 x 500 and 0 time-outs, probe maximum 4.3 s (1 probe over 1 s)**; admin orders list p95/p99 1,157/2,071 ms (was 1,998/9,521), my orders p99 2,358 ms (was 8,220). This is an improvement, **not a pass**: three minutes cannot prove that the stalls are gone (they occurred about once per 8 to 30 minutes), the remaining grants are still tens of MB, and the order lists still miss the 500 ms read target under this saturating load (60 virtual users on the shared laptop). The dashboard command count rose from 12 to 13 (documented in the test). A 60-minute and a 120-minute soak after the fix were **not run** (time); the 30-minute run above was on the build before the fix and is kept as evidence of the defect, not as a pass.

### 14.10 Sustained order throughput, 5 minutes (PASS at 80 orders/s, distributed)

`orders-openloop`, COD, 250 customers, 150 variants, fixed arrival schedule, relaxed limits, after the grant fix: 80 orders/s offered for 300 s: **24,001 offered, 24,001 created, 0 dropped arrivals, 0 business rejections, 0 unexpected errors**, maximum 32 in flight; checkout flow p50/p95/p99 **34/64/149 ms**; place-order p50/p95/p99 19/36/75 ms; free RAM 2,072 MB. Reconciliation after the run: **33/33** (`raw/reconcile-perfaudit-after-5min-openloop.txt`). This extends the 30-second figure for 80/s to 5 minutes; the 100/s and 150/s levels and the hot-variant 60/s level were **not** repeated for 5 to 15 minutes (NOT RUN), so the Round 2 capacity figures (about 100/s distributed, about 60/s hot, saturation near 130-145/s) remain 30-second figures.

### 14.11 Not done in Round 3 (explicit)

| Item | State |
|---|---|
| 60-minute and 120-minute soak | **NOT_RUN** (time and machine memory pressure; the 30-minute run found a defect that was then fixed, so a clean long run on the fixed build is still owed) |
| 100,000-order and 500,000-order datasets | **NOT_RUN** (the scaled generator `dashboard-data` with 5x counts was prepared but not executed; 20,183 orders remain the largest verified set) |
| 5-15 minute open-loop at 100/s distributed and 60/s hot | **NOT_RUN** |
| Final load, stress, spike and recovery set on the final revision | **NOT_RUN**; Round 1 and 2 measurements stand as historical, on earlier revisions |
| Browser memory, interaction latency, administration routes, backend under load for the Angular measurements | **NOT_TESTED** |
| Normal (default) rate-limit workload on the final build | **NOT_RUN** (Round 2 verified the policies and the trusted-proxy behaviour) |
| Full browser suite on all projects | A Chromium subset ran (see below); Firefox, WebKit, the screenshots and the remaining admin suites were not re-run |
| Second independent review of the Round 3 changes (outbox claim, order-list rewrite, exception handler, frontend changes) | **NOT DONE**: only the Round 1-2 review was independent; Round 3 changes have had self-review only |

### 14.12 Readiness verdicts after Round 3

| Area | Verdict | Basis |
|---|---|---|
| Functional completeness | PASS | 483 backend tests, 249 frontend tests, lint clean, production build; Chromium subset below |
| Performance | PARTIAL | Reads and checkout meet targets at moderate load (Round 2); mobile LCP/TBT unmet (accepted limitation); order lists under saturating load unmet (p95 1.2 s); stalls found and reduced, not proven gone |
| Security | PARTIAL | No vulnerable .NET packages; SE-001 (dev tooling `tar`) open by owner exception; `semver` moderate in build tooling; no external pen test |
| Data integrity | PASS | 33/33 rules after every workload (soak, multi-instance, 5-minute open loop); exact oversell and coupon limits across two instances; concurrency tests |
| Scalability | PARTIAL | Two-instance correctness verified; caches and rate limits are per process (staleness up to 10 s and 30 s); e-mail outbox fixed (R3-01); no load balancer or distributed cache tested |
| GitHub publication | NOT DECIDED by this audit | Unchanged from Stage 09 (owner's repository review pending); nothing pushed |
| Public deployment | **NOT READY** | SE-001, mobile LCP/TBT, real-host measurements, secrets and mail delivery still open |

### 14.13 Final regression on the working tree (not yet committed at the time of writing; base `4eb9071` plus the changes listed)

| Suite | Result |
|---|---|
| Backend unit | 44 passed |
| Backend integration | 439 passed after updating the dashboard command budget (12 to 13; the first full run failed exactly that one assertion, deterministic, caused by the order-list change) |
| Frontend unit (Vitest) | 249 passed (40 files) |
| Frontend lint | clean |
| Frontend production build | succeeds (initial 417 kB raw, 104 kB gzip) |
| Browser, Chromium subset (auth, auth layout, storefront, responsive, accessibility, catalog journey and languages, cart, checkout, account, reflow) | **180 passed, 0 failed** (9.6 min, one worker); includes the RTL and accessibility suites. Firefox, WebKit and the administration suites were not re-run |
| Reconciliation | 33/33 after the multi-instance run and after the 5-minute open loop |
| Dependency audits | .NET: none vulnerable; e2e: 0; frontend: SE-001 and one moderate `semver` (section 14.8) |

Charts: the Round 2 and Round 3 charts were **not regenerated** in this round (`tools/performance/make-charts.mjs` was not re-run); the raw data they need are in `raw/`.

## 15. Round 4 (2026-12-20): order-list SQL, outbox review, 60-minute soak, longer open loop, 171k-order database

Base: `dec9cbe` (round 3). Round 4 commits: `23d6296`, `a548094` and the closing commit (see `git log`). Nothing was pushed, merged or deployed. All runs: this laptop (i5-8250U 4C/8T, 7.9 GB), API, SQL Server and load generator on the same machine, **relaxed rate limits (RAW capacity, not production capacity)**, throwaway database `ECommerce_Test_PerfAudit`, synthetic data. The historical Stage 09 and Round 1 to 3 figures above are kept unchanged.

### 15.1 Test-database identity proof (replaces the product-count heuristic)

`guard.mjs` now proves the target from the database side, with no endpoint added to the application: (1) the database name must match `ECommerce_Test_*` and carry the extended property `PerfTestDatabase=1` (set by `tools/performance/mark-test-db.sql`, which itself refuses non-test names); (2) the process listening on the target port must hold SQL sessions (read from `sys.dm_exec_sessions` by its process id), and **every** database those sessions use must be the named one. Anything unverifiable exits with code 2. Checked: `ECommerce_Dev` (refused by name, and the marking script refuses it), `ECommerce_Test_E2E` (refused, not marked), PerfVolume named while the API serves PerfAudit (refused: "uses database(s) ECommerce_Test_PerfAudit"), closed port (fails), empty name (refused), PerfAudit (accepted). Limits (independent review): the mark is a convention, anyone can set it on another database; the check is a point-in-time check.

### 15.2 Order-list bottleneck (R4-01, R4-02): execution-plan evidence

| Step | Evidence |
|---|---|
| Ids query `ORDER BY PlacedAtUtc DESC, Id DESC` | The existing index `(PlacedAtUtc DESC)` carried `Id` ascending, so the tie-breaker forced a full index scan and sort: **259 logical reads, 23 ms** on 58,607 orders. |
| Candidate indexes `(PlacedAtUtc DESC, Id DESC)` and the status/customer variants | Same query: **2 logical reads, 1 ms** (page 500: 24 reads). On 171,240 orders the ids query costs 3 reads; the unfiltered `COUNT(*)` costs 601 reads, 36 ms. |
| Kept change | Migration `OrderListIndexes`: the four existing indexes (`PlacedAt`, `Status_PlacedAt`, `PaymentStatus_PlacedAt`, `CustomerId_PlacedAt`) are **replaced** (same names, `Id DESC` appended). No new index, so no extra write amplification; `Id` was already in each index as the clustered key. Applied only to `ECommerce_Test_PerfAudit`, never to `ECommerce_Dev`. `OrderListIndexTests` (4) pin the definitions. |
| Customer list and `RESOURCE_SEMAPHORE` | The sampler `sql-waits.mjs` (1 s) showed up to 49 pending grants (386 MB) and 12 s waits for 1 MB requests queued behind the customer order-list query (30 MB grant, 13 MB used). Cause: "first line of each order" was a `ROW_NUMBER() OVER (PARTITION BY OrderId)` over **all** order items. Fix: the first line is read in its own query restricted to the page's order ids. |

Same workload (mixed, 60 VUs, seed 12345), same dataset (about 59k orders), one change at a time (`raw/r4-orderlist-*.json`, `raw/r4-waits-*.json`):

| Run | admin orders p95 / p99 | customer "my orders" p95 / p99 | uncached probe max |
|---|---|---|---|
| Before (round 3 build), 180 s | 2,837 / 8,490 ms | 1,098 / 8,977 ms | 12,112 ms (2 stalls over 5 s) |
| Indexes only, 180 s | 555 / 811 ms | 1,172 / 11,267 ms | 13,103 ms (2 stalls over 5 s) |
| Indexes + customer query fix, 120 s | **417 / 703 ms** | **195 / 312 ms** | **564 ms (none over 1 s)** |

The indexes fixed the admin list; the stalls and the customer list needed the second change. In the 60-minute soak no request waited more than 130 ms for a memory grant (largest wait of any kind 3.3 s, `LCK_M_U`).

### 15.3 Independent review of Round 3 (separate read-only agent)

No critical findings. Verified defects fixed in this round, each with a discriminating test:

| ID | Finding | Fix | Test |
|---|---|---|---|
| H1 | The outbox lease used the sweep's start time, so later messages in a batch had almost no lease; a stale worker's unconditional save could overwrite a newer result | Lease starts at the claim (5 min); the result is written only if the row still holds that lease (conditional update) | `A_send_that_outlives_its_lease_cannot_overwrite_the_later_result` |
| H2 | A provider timeout (`TaskCanceledException`) aborted the sweep and never counted as a try, so it retried forever | A take counts as an attempt; cancellations while the application is not stopping are ordinary failures; five tries end in `Failed` | `A_provider_that_always_times_out_ends_in_Failed_after_five_tries` |
| M2 | The 499 handler hid any exception that followed a disconnect | 499 only for `OperationCanceledException` before the response started; anything else is a logged 500 | `A_real_fault_that_follows_a_disconnect_is_still_a_logged_500` |
| M1 | Class comment claimed single-instance harmlessness | Comment rewritten | n/a |

**Delivery guarantee of the outbox: at least once, not exactly once.** A duplicate is possible if the process stops after sending and before recording, if a send outlives the 5-minute lease, or if recording fails. Exactly-once would need a provider idempotency key (the message id) and a deduplicating recipient; it is **not** claimed.

Accepted or open, not changed: `mixed.mjs` is a closed loop (coordinated omission; percentiles cover successful responses only, status counts are reported apart), so capacity claims use the open-loop tool; `OrderExpiryService` does not bump the catalog cache version (staleness up to the 10 s cache time); the identity mark is a convention. Customer isolation of the rewritten order-list queries: the reviewer found no defect, but there is **no dedicated two-customer test yet** (open item). The reviewer did not review the Round 4 fixes above; those are verified by their own tests and the full regression only (**not an independent review**).

### 15.4 Clean 60-minute mixed soak on the corrected build (PASS for stability; some read targets unmet under saturation)

`raw/soak60-mixed.json`, `soak60-resources.csv`, `soak60-waits.json`. Closed loop, 60 VUs (42 visitors, 15 customers, 3 admins), 635 requests/s, relaxed limits, tokens refreshed 96 times (0 failures, 0 retries after 401), restock task keeping stock valid, 60.0 minutes.

| Item | Result |
|---|---|
| Requests | 2,285,434 (visitor 1,699,926; customer 509,395; admin 76,113) |
| Non-2xx, timeouts, HTTP 499, 500, 429 | **0, 0, 0, 0, 0** (all 200/201) |
| Orders placed | 24,095 |
| Uncached probe (500 ms) | 5,968 probes, **max 938 ms**, none over 1 s (round 3: stalls to 14.6 s) |
| Visitor list / search / detail p95 | 274 / 306 / 243 ms (**read target 200 ms not met under this saturating load**) |
| Customer me / cart / quote / my orders p95 | 87 / 124 / 146 / 150 ms (met) |
| Add to cart p95; place order p95 (checkout) | 323 ms (target 500, met); 975 ms (target 1,000, met) |
| Admin dashboard / product list / orders list p95 | 38 / 393 / 421 ms (target 500, met); dashboard p99 812 ms |
| API working set / private bytes | 308 MB at 13 min, 291 MB at 60 min (flat after warm-up); private 183 MB flat |
| Handles / threads | 1,325 at 13 min, 1,376 at 54 min (about +50 in 40 min); threads 34 to 37 |
| Database size | 400 MB to 464 MB (the growth is the 24,095 orders) |
| Machine | max committed memory 55.5 %, max paging 1 %, minimum free RAM 801 MB, 74 GB disk free, guard never aborted; generator loop delay p99 32 ms, max 195 ms |
| Reconciliation afterwards | **33/33 on 84,608 orders** (`raw/reconcile-perfaudit-after-soak60.txt`) |

The intermittent multi-second stalls of round 3 did **not** recur in 60 minutes. The 14 residual 500s and the timeouts of round 3 were not reproduced either (0 in 2.28 million requests); attributing them to the stalls is an inference. The 120-minute soak was **not run**.

### 15.5 Open-loop order throughput, 5 minutes per level (`orders-openloop.mjs`)

| Workload | Offered / created | Dropped | Checkout flow p50 / p95 / p99 | Place order p95 | Errors | Verdict |
|---|---|---|---|---|---|---|
| 80/s distributed (round 3, kept) | 24,001 / 24,001 | 0 | 34 / 64 / 149 ms | n/a | 0 | PASS |
| 100/s distributed, pool 500 | 30,002 / 30,002 | 0 | 46 / 183 / 2,115 ms | 106 ms | 0 | **PASS** (p99 over 2 s noted) |
| 60/s on 3 hot variants, pool 500 | 18,001 / 18,001 | 0 | 28 / 45 / 59 ms | 25 ms | 0 | **PASS** |
| 100/s distributed, pool 300 (first attempt) | 30,001 / 29,628 | **273** | 42 / 2,401 / 4,142 ms | 965 ms | 100 x 401 | **NOT STABLE as run**: all 300 simulated customers were in flight (generator limit), and the tool's access tokens expired after 10 minutes (it has no refresh; the 401s are a tool limit, not an application defect). Repeated with a larger pool; kept as evidence. |

Reconciliation after these runs: **33/33 on 171,240 orders** (`raw/reconcile-perfaudit-after-r4-openloop.txt`). Single-machine result: it says nothing about a distributed deployment. 5-minute levels are not a 15-minute capacity proof.

### 15.6 Larger database: largest verified dataset **171,240 orders** (4,409 customers)

Reached by the Round 4 workloads on top of the Round 2 volume data, so these orders are real checkout output, reconciled 33/33 (not scaled SQL inserts). The scaled 100k script was not needed. **500,000 orders were not attempted.**

| Load on the 171,240-order database | Result |
|---|---|
| 60 VUs closed loop, 180 s (`r4-mixed-171k-orders.json`, 701 rps) | my orders p95 117 ms; place order p95 881 ms; dashboard p95 39 ms; admin product list p95 323 ms; **admin orders list p95 966 ms (500 ms target not met under saturation)**; probe max 507 ms; 0 errors |
| 10 VUs, 90 s (`r4-mixed-171k-light10.json`, 662 rps) | all targets met: visitor list p95 43, detail 30, search 47 ms; my orders 22; place order 104; dashboard 7; admin product list 59; **admin orders list p95 192 ms**; probe max 146 ms; 0 errors |

The unfiltered `COUNT(*)` (601 reads) is the largest cost left in the admin list. Not optimized further: a cached or approximate total would change behaviour, which is an owner decision.

### 15.7 Angular mobile (PF-002, PF-003): investigated, still PARTIAL

* The earlier "302 kB" and "417 kB" are different quantities: 302 kB is the raw size of the 12 initial JavaScript files; **417 kB is the Angular build's "initial total", which adds the 103 kB `styles.css`** (the Bootstrap file under `vendor/` is outside it). The current build's initial JavaScript is about 315 kB raw.
* The mobile LCP element is the 32 kB home hero image (`auth-hero.webp`); first contentful paint comes at about 3.0 s only because the framework bundle must download and execute at 4x CPU slowdown first.
* One low-risk change tried: `boot.js` now also preloads that image on the home page (`/`), as it already did for the account pages. Median of 3 (mobile profile): LCP 4.70 s to 4.41 s, TBT 340 ms to 312 ms, FCP 3.05 s to 3.70 s. The differences are inside run-to-run spread (LCP runs 4.33 to 4.49 s): **no measurable gain; the 2.5 s target is not met**. Kept because it is harmless; it is not claimed as an improvement.
* **SSR, prerendering, hybrid rendering and hydration were not experimented with in this round.** The evidence points to JavaScript execution as the cost, so server-rendered HTML is the only change that could move LCP substantially; it changes deployment (a Node server or build-time prerender of data-driven pages, cache and personalization boundaries). It stays an owner decision.
* Not done: Lighthouse on the administration routes, browser memory and interaction latency under backend load.

### 15.8 Security re-check

.NET: no vulnerable packages (all six projects). Frontend `npm audit`: 19 findings (18 moderate, 1 high). The high one is `tar` 7.5.24, reached only through `@angular/cli` to `pacote` to `node-gyp` (build tooling, never in the browser bundle); new advisories were published since round 3. `npm audit fix` applied nothing (no change to `package.json` or the lock file); the remaining fixes need `--force` and a major Angular CLI/build change, so **SE-001 stays open under the DEC-055 exception** and was not suppressed. Unchanged: password hashing strength, trusted-proxy restrictions (the reviewer confirmed the CIDR validation), cache authorization (personalised or cookie-setting responses are not cached publicly), no identity endpoint exposed. Production-configuration, development-endpoint exclusion and sandbox isolation were last verified in Stage 09 and Round 2; **not re-verified in Round 4**.

### 15.9 Final regression (Round 4 working tree)

| Suite | Result |
|---|---|
| Backend unit | 45 passed |
| Backend integration (including the new OutboxLeaseTests and OrderListIndexTests) | 445 passed (backend total 490, 0 failed) |
| Frontend unit | 249 passed (40 files) |
| Frontend lint / production build | clean / succeeds |
| Browser, full Chromium suite (all spec files including administration) | **400 passed, 0 failed, 15 skipped** (23.7 min, 415 tests; the skipped tests are not counted as passed) |
| Firefox, WebKit | **not run** |
| Reconciliation | 33/33 after the soak and after the open-loop runs |

### 15.10 Consolidated capacity table (this laptop, RAW, relaxed rate limits, synthetic data)

Revision: `a548094` built in Release (the frontend preload edit is not part of the backend runs); rows 6 and 7 ran on `23d6296` plus the uncommitted customer-query fix of the same day. Hardware: i5-8250U 4C/8T, 7.9 GB, SQL Server and load generator on the same machine. Rate limits in every row: relaxed to 100,000,000 per minute (RAW).

| # | Workload | Orders in DB | Users / arrival | Offered rps | Successful rps | Orders/s | Dropped | p50 / p95 / p99 (ms) | Unexpected errors | Duration | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Mixed, closed loop (soak) | 60k to 85k | 60 VUs | 635 | 635 | 6.7 | n/a (closed loop) | list 90/275/449; place order 445/975/1,427; admin orders 167/421/641 | 0 of 2,285,434 | 60 min | stability PASS; catalog read p95 200 ms not met at saturation |
| 2 | Open loop, distributed orders | about 94k to 124k | 500 customers, 100 arrivals/s | 100 orders/s | 100 | 99.98 | 0 | checkout flow 46/183/2,115 | 0 of 30,002 | 5 min | PASS |
| 3 | Open loop, 3 hot variants | about 124k to 142k | 500 customers, 60 arrivals/s | 60 orders/s | 60 | 59.99 | 0 | checkout flow 28/45/59 | 0 of 18,001 | 5 min | PASS |
| 4 | Mixed, closed loop, large DB | 171k | 60 VUs | 701 | 701 | 7.0 | n/a | my orders 62/117/169; admin orders 427/966/1,232 | 0 | 3 min | admin orders list target not met under saturation |
| 5 | Mixed, closed loop, large DB, moderate | 171k | 10 VUs | 662 | 662 | 5.5 | n/a | admin orders 133/192/239; list 2/43/54; place order 48/104/135 | 0 | 1.5 min | all targets met |
| 6 | Order-list A/B, before | 59k | 60 VUs | 482 | 482 | 2.4 | n/a | admin orders 711/2,837/8,490 | 0 (probe max 12.1 s) | 3 min | historical, defect |
| 7 | Order-list A/B, after | 59k | 60 VUs | 529 | 529 | 5.6 | n/a | admin orders 131/417/703 | 0 (probe max 0.56 s) | 2 min | improvement |

Rate limits at default values were **not** exercised in this round. Nothing here is a production capacity claim.

### 15.11 Not done in Round 4 (explicit; no result is implied)

* 120-minute soak; 500,000-order dataset; 15-minute open-loop levels.
* Final stress, spike and overload-recovery set on the last revision; a run with default rate limits; a multi-instance re-run after the outbox change (the outbox is covered in-process only).
* SSR / prerender experiment; administration-route Lighthouse; browser memory and interaction latency.
* Firefox and WebKit suites.
* A dedicated two-customer order-list isolation test (reviewer M3); an independent review of the Round 4 fixes (outbox lease, indexes, query rewrite).
* Charts for round 4 are in `charts/r4-*.svg` (order-list p95 and p99, probe maximum, soak memory); the earlier charts were not regenerated.

### 15.12 Readiness verdicts after Round 4

| Area | Verdict | Basis |
|---|---|---|
| Functional completeness | PASS | 490 backend and 249 frontend tests, lint, build; Chromium result in 15.9 |
| Performance | PARTIAL | Stable 60 min with no errors and no stalls; checkout, writes and admin pages meet targets; catalog read p95 and admin orders list miss 200/500 ms only at saturating closed-loop load (they meet them at 10 VUs); mobile LCP 4.4 s and TBT 312 ms unmet |
| Security | PARTIAL | No vulnerable .NET packages; SE-001 (`tar` in dev tooling) open by owner exception, no compatible fix; no external penetration test |
| Data integrity | PASS | 33/33 after the soak and the open loops (171k orders); race and concurrency tests pass; outbox is at least once (documented, duplicates possible) |
| Scalability | PARTIAL | One machine only; caches and rate limits per process; two-instance correctness verified in round 3 only |
| GitHub publication | NOT DECIDED by this audit | Nothing pushed |
| Public deployment | **NOT READY** | SE-001, mobile LCP/TBT, no real-host measurement, default-rate-limit and spike/recovery runs on the final revision outstanding, secrets and mail delivery |
