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


## 16. Round 5 (2026-12-20/21): final engineering closure

Source revision of the code measured: `5c9b904` (Round 5 review fixes); later commits change tools, tests and documents only. Same laptop (i5-8250U, 4 cores / 8 threads, 7.9 GB), API, SQL Server and generator on one machine. Nothing was pushed, merged or deployed. `ECommerce_Dev` was touched exactly once, by the authorized migration in 16.4; no load was ever run against it. Historical measurements of earlier rounds stand unchanged.

### 16.1 Independent review of Round 4 (separate read-only agent; it ran nothing)

No Critical or High findings. Resolved:

| Finding | Resolution |
|---|---|
| M1 the migration dropped and re-created four indexes (a window with no index, offline) | Rewritten as `CREATE INDEX ... WITH (DROP_EXISTING = ON)` per index, so the table is never without it; the rebuild still takes a schema lock, so a maintenance window is advised on a large table. Up **and Down** were run on an isolated database (`ECommerce_Test_MigCheck`): before, after Up, after Down, definitions as expected (Down restores exactly the previous four) |
| M2 `guard.mjs` took the first listener on the port (IPv4 and IPv6 can differ); stale header comment | Collects every listening PID and refuses unless exactly one; comment corrected |
| M3 the outbox send had no per-send timeout (a hung provider blocked the sweep and outlived the lease) | Each send is bounded by a linked token that cancels 30 s before the lease ends; a timeout counts as a failure (the existing filter treats it as such) |
| L1 attempt count can reach six after a crash between the fifth take and its result | **Documented, not changed**: at most five tries per live run, at most six sends after a crash. Filtering on `AttemptCount` would leave such rows Pending forever (a silent loss), which is worse than one extra duplicate under at-least-once |
| L2/L3/L4/L5/L6 | Accepted as the reviewer described them (shutdown mid-send is covered by at-least-once; `AttemptCount` also counts a successful send; the lease check is an exact timestamp match; `HasStarted` is harmless; EF index descending notation is equivalent) |

Methodology notes from the reviewer, accepted: the 100/s pool-300 failure (273 dropped, p95 2.4 s) coincided with server tail latency, so "generator limit" is a partial explanation, not proven; the soak's customer order list runs on a few customers with about 1,600 orders each (a heavy list, not a typical customer); the mixed tool is a closed loop. Spot checks of the headline Round 4 numbers against the raw JSON matched. **This review covered the Round 4 code. The Round 5 fixes above were verified by tests and regression, not by that reviewer** (see 16.13 for the final review).

### 16.2 Customer data isolation (new `CustomerIsolationTests`, 5 tests)

Two customers with five interleaved orders each: every page of sizes 1, 2, 3, 5 and 100 holds exactly the caller's orders newest first, none of the other's, and a page past the end is empty; the other customer cannot read, invoice, cancel or start a payment for the first customer's order (all 404, order unchanged), anonymous callers get 401, the owner still can; guessed, lower-case, oversized and injection-shaped order numbers reveal nothing; 24 concurrent readers while the other customer places an order never see foreign orders; a customer cannot use any administrator order endpoint (403). The customer list has only paging (no filter or sort parameters), so those cases do not exist for it.

### 16.3 Order-list COUNT on 171k+ orders (stopped by design)

On PerfAudit (173,158 orders) the unfiltered `COUNT(*)` already uses the narrowest index (`IX_Orders_PlacedAt`, 611 pages, 603 logical reads); a status filter reads 881. An exact total needs those pages. The only cheaper exact answers are an indexed view or a maintained counter table, which are schema changes the owner excluded, and approximate or stale totals were not authorized. **Limitation documented, optimization of this query stopped:** administration orders list p95 about 190 ms at 10 users, 966 ms at 60 saturating users on 171k orders (target 500 ms).

### 16.4 Migration `OrderListIndexes` applied to `ECommerce_Dev`

Prerequisites checked and recorded: database identity `ECommerce_Dev` on the local default instance; no application or session was using it (0 user sessions, nothing listening on the API ports); history table held only `InitialSchema`, so the new migration was the **only** pending one; 2 orders in the database; 68 GB free; full backup taken with `COPY_ONLY, CHECKSUM` into the instance's default backup folder and verified with `RESTORE VERIFYONLY` (valid); the migration had been run up and down on an isolated database. Applied with `dotnet ef database update` against that connection only. Afterwards: history = `InitialSchema`, `OrderListIndexes`; 2 orders; the four indexes now end in `Id DESC`; `DBCC CHECKDB` clean. Nothing was seeded, reset or deleted. Roll back with `dotnet ef database update 20261211082340_InitialSchema` (tested on the isolated database) or restore the backup. The reviewer's M1 change (DROP_EXISTING) was made before this application; that mechanical change was tested up and down but, like the other Round 5 fixes, not reviewed by the earlier reviewer.

### 16.5 Angular PF-002 / PF-003: prerender experiment (experiment only; branch `exp/ssr-prerender`, not merged; the owner decides)

Method: separate git worktree, `@angular/ssr` 21.2.33 added with `ng add`, **static prerender of the home route only**, everything else `RenderMode.Client`; production builds of both variants served by the same static server; Lighthouse 12.8.2 mobile profile (slow 4G, 4x CPU) 5 runs and desktop 3 runs; raw `raw/r5-lh-csr-home-*.json`, `raw/r5-lh-prerender-home-*.json`.

| Home page | LCP (median of runs) | FCP | TBT | CLS | Transfer |
|---|---|---|---|---|---|
| Mobile, client-rendered (current) | 4,538 ms | 3,721 ms | 397 ms | 0 | 529 kB |
| Mobile, prerendered | **3,874 ms** | 3,628 ms | 450 ms | 0.003 | 547 kB |
| Desktop, client-rendered | 1,299 ms | 987 ms | 15 ms | 0.041 | 529 kB |
| Desktop, prerendered | **802 ms** | 625 ms | 34 ms | 0.042 | 547 kB |

What it showed: prerendering lowers the LCP by about 0.7 s on mobile (15 %) and 0.5 s on desktop, but **mobile LCP stays at 3.9 s against the 2.5 s target and TBT is unchanged or slightly worse** (median 397 to 450 ms; the prerender runs ranged 417-542 ms, noisy; one prerender FCP run was 2.2 s against about 3.6 s for the others). **Inference, not proven:** a one-off probe that served an *empty* Bootstrap stylesheet (3 runs, not committed) still gave FCP 3.47 s, which suggests the render-blocking CSS is not the floor; the likely cause is that, under the simulated 1.6 Mbps link, the roughly 315 kB of JavaScript that is preloaded alongside the picture competes for bandwidth. No per-resource breakdown was recorded. A larger lever for mobile is therefore less JavaScript before the first paint, which SSR does not give.

What it cost and what must be solved before any adoption: (1) the first build rendered "the page could not be loaded" into the HTML because the translation files are fetched over HTTP, which does not exist at build time; the experiment needed a server-only HTTP interceptor that reads `public/i18n` from disk; (2) the home page's categories and newest products come from the API and would be frozen at build time, so the experiment skips them on the server (the browser fetches them), which means price and stock freshness are preserved but the product grid is not in the first HTML; (3) the language is a browser preference (`localStorage`), so a prerendered page can only be English; Arabic and Hebrew visitors get the English HTML corrected before first paint by `boot.js` (direction and theme) and then translated by the application. A browser check with the saved language `en`, `ar` and `he` showed the right heading, direction and eight product links in both variants; **hydration mismatches would not be logged by a production build, so "no mismatch" is not proven**; (4) the prerendered page bakes in `lang`, `dir` and theme attributes that `boot.js` rewrites; (5) deployment moves from "static files" to "static files plus a build step that needs the translation files" (still no Node server because the output mode used was static). Server CPU/memory and throughput were not measured because a static prerender adds no server work; incremental hydration, hybrid SSR with a Node server, product and catalog routes, interaction latency and browser memory were **not** tried.

**Recommendation (for the owner, not applied):** do not adopt SSR for the sake of the LCP target. If a portfolio-level improvement is wanted, prerendering the home page is a modest, low-risk gain (about 0.7 s) at the cost of the items above; reaching 2.5 s on this mobile profile needs a smaller initial JavaScript budget first. The measured Angular result is still **PARTIAL**.

### 16.6 Security closure

**npm audit: 19 findings (18 moderate, 1 high) before; 0 after.** All 19 were in build and test tooling: none of the packages is a runtime dependency (`npm audit --omit=dev` showed a single moderate, `semver`, which Angular's builder pulls in; the shipped bundle contains no npm package other than the ones listed in `dependencies`). Chains: `tar` (high, 20 advisories, all about extracting hostile archives) via `@angular/cli` -> `pacote` / `node-gyp`; `minimatch` and `glob` (denial of service on crafted patterns) via `npm-packlist`, `ignore-walk`, `@npmcli/package-json`; `css-what` (selector parser exhaustion) via `beasties` (Angular's critical-CSS inliner) -> `css-select`; `semver` (ReDoS on range parsing); `tuf-js`, `@tufjs/models`, `sigstore`, `pacote` (transitive of the same chain); `@angular-eslint/*`, `angular-eslint` (they depend on the vulnerable `@angular/cli`). Exploitability: each needs the developer or the CI to feed hostile archives, patterns or CSS to the tool; none is reachable from a visitor of the site. `npm audit fix` changed nothing (the fixes it names are major Angular jumps). Remediation applied: `overrides` in `frontend/package.json` pinning `semver` 7.8.6, `tar` 8.1.10, `css-what` 8.1.0, `minimatch` 11.0.19 and `glob` 15.0.9, without any Angular major upgrade. **Verified after the change:** production build, lint, 249 unit tests, and the complete Chromium end-to-end suite (16.10) pass. Remaining risk: the overrides run `node-gyp` on `tar` 8 and `glob` 15 and `minimatch` 11 under tools written for older majors, combinations their maintainers did not release together; they are used only when a native add-on is compiled or a package is packed, neither of which this project does. Raw: `raw/r5-npm-audit-before.json` (19) and `raw/r5-npm-audit-after.json` (0). SE-001 is therefore **resolved by a compatible override**, with that caveat, and `docs/security/SECURITY_EXCEPTIONS.md` is updated; a normal Angular update should replace the overrides when it lands.

Also re-checked: no committed secret (signing key, gateway secret and connection string are required from the environment; startup tests prove it fails closed); the production bundle contains no development routes (`DEV_ROUTES` is empty outside the development configuration); the API description and permissive CORS are Development-only (tests); forged forwarded headers are ignored without a trusted proxy (16.7); payments use the simulator only; no new package was added to the backend and no backend package is flagged.

### 16.7 Default (shipped) rate limits

`tools/performance/ratelimit-normal.mjs`, raw `raw/r5-ratelimit-normal.json`. The generator acts as a trusted reverse proxy (API started with `ForwardedHeaders__KnownProxies=127.0.0.1,::1`) and sets a distinct `X-Forwarded-For` per simulated client. **Nothing was raised or disabled.** Distinct from every RAW figure in this report.

| Test | Result |
|---|---|
| 150 independent clients, 240 requests/min each (below 300), 60 s, 600 req/s total | 36,000 requests, **all 200, 0 `429`**; p50/p95/p99 28 / 62 / 133 ms |
| One client at 20 req/s for 20 s with a second client beside it | offender 300 x 200 then 100 x `429` (with `Retry-After`); **bystander 40/40 x 200** |
| Offender after the window | 5/5 x 200 (recovered) |
| Sign-in limit (5 per minute per address+email) | attempts 1-5 `401`, 6-8 `429`; other email from the same address 200; another address 200 |
| 30 customers shopping at human pace (register, sign in, browse, address, cart, quote, order, orders) | 30/30 orders created, 150 x 200 and 90 x 201, **0 `429`** |
| Forged distinct `X-Forwarded-For` against an API with no trusted proxy, 400 requests | 300 x 200 then 100 x `429`: the header cannot buy new partitions |

Limits are per process: with N instances the effective limit is N times larger (16.8). Normal-configuration capacity is therefore a per-client allowance, not a site throughput figure; the site throughput is the RAW figure of 16.9.

### 16.8 Multi-instance after the outbox change (two API processes, one database, one signing key; raw `raw/r5-multi-instance.json`)

Access token from A used on B: 200. Refresh cookie from A refreshed on B: 200, the old cookie then on A: 409 (superseded, no revocation), the new cookie from B works on A. Oversell: stock 25, 60 buyers split across both: **exactly 25 orders**, 35 `out_of_stock`, stock 0. Coupon limited to 10, 40 buyers: **exactly 10 orders**, 30 `coupon_unavailable`, 10 redeemed in the database. Price changed on A: A shows it at once, B after **9.7 s** (the 10 s cache lifetime). Outbox with live delivery: both instances drained the same backlog of pending messages at once; for the 335 messages sent in the observation window (observed in the run; the mail folder is not committed, so this figure is not in `raw/`) the mail folder held **335 files, no message id twice, every attempt count 1**, and no (order, type) pair was sent twice. That is evidence of no duplicate in this run, **not** a proof of exactly-once delivery: the guarantee stays at-least-once (a crash after the send and before the record, or a send longer than the lease, can duplicate). Process-local state unchanged: catalog cache 10 s, dashboard cache 30 s, per-instance rate limits. Not tested: a worker crash mid-send on two live instances (covered in process by `OutboxLeaseTests` and `OutboxConcurrencyTests`).

### 16.9 Stress, spike and overload recovery on the final revision (RAW limits, Release build, PerfAudit with 173k to 201k orders)

| Scenario | Result |
|---|---|
| Cached catalog reads, 50 / 200 / 400 / 800 users, 20 s each | 4,637 / 5,310 / 5,064 / 4,713 req/s, 0 errors; p95 18 / 56 / 113 / **222 ms**, p99 30 / 69 / 139 / 1,087 ms. Read p95 target (200 ms) holds to about 400 users and is exceeded at 800 |
| Uncached unique-key reads, 25 / 50 / 100 / 200 users | about 380 req/s at every level (the ceiling), 0 errors; p95 **162** / 342 / 671 / 994 ms. Target holds only to about 25 users |
| Spike 10 -> 400 -> 10 -> 1000 -> 10 (uncached) | 0 errors; p95 62 ms, **1,978 ms** at 400, 62 ms, **4,390 ms** at 1000, 61 ms: back to baseline in the first window after each spike |
| Checkout, open loop, distributed, 60 s per level (committed raw: `r5-openloop-overload-recovery.json`) | **160/s offered: 126.4 created per second**, 1,467 arrivals not served (all customers busy), checkout p95 7.5 s, place-order p95 3.1 s, **0 unexpected errors**. An earlier run of the same tool in the same session (console output only; its raw file was overwritten by the re-run, so **not committed**) showed 40/s and 120/s stable (120/s: 119.9 created, flow p95 613 ms) and 160/s at 129.6 created per second with 1,415 not served. Round 4 committed 100/s for 5 minutes |
| Recovery after the 160/s overload | two consecutive 20/s levels: 1,201 of 1,201 created each, flow p95 43 ms, place-order p95 24 ms, no drops: **recovered within the first 60 s window** (finer timing not measured; the tool's `--continue` option, added to run past an unstable level, is not recorded in the output file) |
| Reconciliation afterwards (33 rules) | **33/33 ok on 201,486 orders** (6,158 customers), `raw/r5-reconcile-after-stress.txt` |

Classification: the uncached read ceiling (about 380/s) and the checkout ceiling (about 125-130 orders/s) are **hardware-limited** on a 4-core laptop shared with SQL Server and the generator; no scenario produced an error, a timeout or a data defect. The 4,000-5,000 req/s cached figure is generator-and-API-on-one-machine, not a site claim. A lower-rate open loop (100/s for 5 minutes, 60/s on three hot variants) was proven in Round 4 and is not repeated.

### 16.10 120-minute soak: **INTERRUPTED, NOT A RESULT**

Started on the final build with the Round 4 mix (60 users: 42 visitors, 15 customers, 3 administrators, relaxed limits, PerfAudit). The owner asked for a safe shutdown after **about 22 of 120 minutes** (1,320 s); every process was stopped by process id. Only `raw/soak120-mixed.json.partial` (a periodic snapshot, no final summary) and `raw/soak120-resources.csv` (44 samples; API working set 284 MB, private 181 MB, 1,348 handles, 35 threads at the last sample) exist. **The soak is not counted as passed or failed; it must be restarted from the beginning.** The successful 60-minute soak of Round 4 stands. A first launch of this soak used a wrong user mix (my mistake: the share options are percentages) and was discarded after about two minutes.


### 16.11 Final regression (revision `5c9b904` plus tool-only changes)

| Suite | Result |
|---|---|
| Backend `dotnet test ECommerce.sln` (45 unit + 450 integration, includes the 5 isolation tests, schema/index, outbox, cache, authorization, payment, reconciliation-adjacent and migration tests) | **495 passed, 0 failed, 0 skipped** |
| Angular unit | **249 passed** (40 files); lint clean; production build OK; type check is part of the build |
| Chromium, the complete suite including administration, responsive, RTL and accessibility specs | **400 passed, 0 failed, 15 skipped** (24.4 min). Skipped tests are not counted as passed |
| Firefox, the 60-test smoke subset | **59 passed, 1 failed** (`checkout.spec.ts:67`, the intermittent test already in `KNOWN_ISSUES.md`); re-run alone: passed. Counted as 59/60 plus one flaky pass |
| WebKit (Desktop Safari over the HTTPS development server), the same subset | **54 passed, 6 failed**: five failures are the console error "Importing a module script failed" (the self-signed development certificate, the known environment limit), one is a 30 s page timeout. No application fault was identified; **not counted as passed** |
| Migration up/down | run on an isolated database (16.1) and covered by `OrderListIndexTests` |

### 16.12 Not done in Round 5 (explicit)

* **500,000-order dataset:** not attempted. The largest verified dataset is **201,486 orders** (reconciled 33/33); 500k would add little evidence for the targets in question and risks the laptop.
* Lighthouse on administration routes, browser memory and interaction latency under backend load; incremental hydration and hybrid SSR with a Node server; any SSR/prerender of product and catalog routes.
* Two live instances with a worker crash mid-send.
* A regression test for the per-send outbox timeout: the lease is a private constant, so the 4.5-minute limit cannot be exercised without making it injectable (open; a sender that ignores its cancellation token still blocks the sweep). Further isolation cases suggested by the reviewer and not written: replay of another customer's idempotency key, cart isolation, identical-timestamp tie-break seeded directly, payment fields read from order detail.
* Real-host measurement, real mail delivery, a distributed rate limiter and a shared cache (not built, by decision).

### 16.13 Review status after Round 5

A second separate read-only reviewer examined the Round 5 commits and this section. No Critical or High. Medium findings, all handled in this text: raw data missing for two overload levels (now stated as console-only and not committed), no regression test for the per-send outbox timeout (recorded as open in 16.12), the prerender explanation stated as fact (now labelled inference), "SE-001 closed" without audit evidence (raw before/after audit files and `SECURITY_EXCEPTIONS.md` added). Low findings recorded in 16.12 (extra isolation cases, `--continue` not recorded in output). The final state of the code was **not** re-reviewed after those text corrections.

### 16.14 Verdicts after Round 5 (checkpoint; the soak and some experiments are unfinished)

| Area | Verdict | Basis |
|---|---|---|
| Functional completeness | **PASS** | 495 backend tests, 249 unit, 400 Chromium end-to-end (15 skipped, not counted) |
| Backend performance | **PARTIAL** | Checkout 125-130 orders/s sustained maximum, stable to 120/s; read p95 200 ms holds to about 400 cached users and 25 uncached users; admin orders list 966 ms at 60 saturating users on 171k orders |
| Frontend performance | **PARTIAL** | Mobile LCP 4.5 s (3.9 s prerendered, experiment only), TBT about 400 ms; desktop meets the targets |
| Database efficiency | **PASS with a documented limit** | Order-list indexes applied and measured; exact COUNT needs about 600 pages and was left alone by decision |
| Data integrity | **PASS** | Reconciliation 33/33 on 201,486 orders; isolation tests |
| Concurrency correctness | **PASS** | Oversell, coupon and outbox races across two instances; no duplicate in the observed run (at-least-once, not exactly-once) |
| Reliability | **PARTIAL** | 60-minute soak clean (Round 4); the 120-minute soak was interrupted; spike and overload recover within a window |
| Security | **PARTIAL** | npm audit 0 findings through overrides; defaults and forged-header behaviour verified; real-host and secrets management still owed |
| Scalability | **PARTIAL** | Process-local caches and limiters; hardware-limited on one laptop |
| Portfolio readiness | **READY with stated limits** | Evidence and limits are documented |
| GitHub publication readiness | **Owner decision** | Nothing pushed |
| Public deployment readiness | **NOT READY** | Mobile LCP/TBT, no real-host measurement, mail delivery, 120-minute soak, hydration/SSR decision |

---

## 17. Round 6 (2026-12-21): correctness gates, frontend measurements, dependency review, 120-minute soak

**Revision.** Application code under test: `57b09ed` (Round 5 `5c9b904` plus `OrderEmails.cs` lease key and clamp, nothing else in `backend/src` or `frontend/src`). Later commits are documentation only and are named in section 17.12. Nothing was pushed, merged or deployed. `ECommerce_Dev` was not touched in this round.

### 17.1 Correctness tests added (all deterministic except one bounded real-time wait)

| Area | Tests | What they pin |
|---|---|---|
| Outbox timeout | `A_hung_provider_is_cancelled_by_the_per_send_timeout_and_counts_as_a_failed_try` | The lease is now configurable (`Email:OutboxLeaseSeconds`, default 300, clamped to 30-3600 s in Production and 2-3600 s elsewhere). With a 2 s lease a provider that waits on its cancellation token is cancelled after 1 s of **real** time (the one real-time dependence; asserted between 0.5 s and 30 s), the sweep returns, the message stays `Pending` with attempt 1 and `LastError = TaskCanceledException` |
| Lease ownership | `A_message_under_a_live_lease_is_not_taken_by_a_second_sweep`; existing `A_send_that_outlives_its_lease_cannot_overwrite_the_later_result` | A second sweep inside the lease sends nothing (1 call in total); a stale worker's result is refused |
| Cancellation | `Stopping_the_application_mid_send_leaves_the_message_pending_and_it_is_sent_after_the_lease` | A shutdown while sending propagates, leaves the message `Pending` with the attempt counted, it is not taken again inside the lease and is sent after it (a possible duplicate, documented) |
| Retry | `A_failed_try_is_not_repeated_before_its_backoff_and_is_repeated_after_it`; existing five-tries test | Backoff 3^n minutes honoured; five failed tries end `Failed` |
| Isolation (3 new, 8 in the class) | idempotency-key replay across customers; cart isolation; same-instant order paging | The same `Idempotency-Key` used by a second customer creates **that customer's own** order (exactly 201, different number) and never returns or changes the first customer's; the first customer's replay returns their own order; carts are separate; orders with identical `PlacedAtUtc` page without gaps or repeats, higher id first |

**Not claimed:** exactly-once e-mail delivery. The guarantee stays **at least once** (DEC-106). A send that ignores its cancellation token is still not bounded by the timeout, and the order read before the send is bounded only by the host token (reviewer L1); neither can leave a message stuck, because the lease expires.

Backend suite on `57b09ed`: **502 passed, 0 failed, 0 skipped** (45 unit + 457 integration; was 495).

### 17.2 Independent review of the Round 5 and Round 6 changes (third review, separate read-only agent, ran nothing)

No Critical, no High. Findings and what was done:

| # | Finding | Resolution |
|---|---|---|
| M1 | Documents stale for Round 6 | This section, status files and DEC-108 updated |
| M2 | Overrides are a global forced-major change; "0 vulnerabilities" cannot validate it; SE-001 "Resolved" overstated | New `docs/security/DEPENDENCY_OVERRIDES.md`; SE-001 now **Mitigated, compatibility risk accepted**; removal trigger and CI checks listed |
| M3 | "bundle holds no npm package other than the declared dependencies" too strong; semver is in the production graph | Statement **withdrawn** (see DEPENDENCY_OVERRIDES.md). No bundle analysis was done |
| M4 | Idempotency isolation test accepted any 4xx (partly vacuous) | Tightened: Bob exactly 201 with a different order number, Alice's replay returns her own order. Passes: the production contract is per-customer |
| M5 | `measure-api/dashboard/signin.mjs` could load whatever API they default to (7080/7081) | They now refuse unless `PERF_CONFIRM_TARGET` equals the API address and it is local. `sql-waits.mjs` checks only the database name and reads DMVs only; the identity proof in `guard.mjs` runs once at start (time-of-check, time-of-use) |
| L1 | New lease key unbounded and undocumented | Clamped (above); documented here. It is not in `appsettings` or the README yet |
| L2/L3 | Outbox claims verified sound; one test depends on real time; a poll loop has no own timeout | Accepted; real-time dependence stated in 17.1 |
| L4 | Migration and list rewrite look semantically unchanged; first-line choice rewritten before the reviewed range, Designer/snapshot not checked | Accepted as stated; `OrderListIndexTests` and the 502-test run cover the semantics, the snapshot was not diffed by hand |

### 17.3 Dependency overrides (full record: `docs/security/DEPENDENCY_OVERRIDES.md`)

Clean copy, `npm ci` (581 packages, 41 s, lockfile unchanged): `npm audit` **0**; production build 31 s; lint clean; **249 Angular unit tests pass**. With the overrides removed from the same files: **19 findings (18 moderate, 1 high)** (`raw/r6-npm-audit-without-overrides.json`), so every override is still needed. Parents asking for older majors (`@babel/core` semver 6, `eslint` minimatch 3, `node-gyp` tar 7, `@npmcli/package-json` glob 13) are the compatibility risk; code paths that only `npm pack`, `ng add`, `ng update` or `node-gyp` use were **not exercised**. Node must stay at 22 or newer (`tar` 8). Zero reported advisories is not proof of security.

### 17.4 Frontend on authenticated administration routes (production build behind `serve.mjs`, perf API, PerfAudit with 210,000 orders; `tools/performance/frontend-auth.mjs`; Lighthouse 12 with a signed-in browser, simulated throttling; median of 3; raw `raw/r6-frontend-auth-en-idle.json`)

| Route | Mobile LCP | Mobile TBT | Mobile score | Desktop LCP | Desktop TBT | Desktop score |
|---|---|---|---|---|---|---|
| /admin (dashboard) | 4,330 ms | 389 ms | 0.68 | 1,026 ms | 15 ms | 0.98 |
| /admin/orders | 3,654 | 328 | 0.73 | 1,005 | 13 | 0.98 |
| /admin/products | 4,424 | 354 | 0.68 | 1,044 | 6 | 0.97 |
| /admin/inventory | 3,929 | 204 | 0.74 | 1,023 | 0 | 0.97 |
| /admin/customers | 3,774 | 435 | 0.74 | 961 | 6 | 0.98 |
| /admin/coupons | 4,403 | 276 | 0.72 | 1,043 | 0 | 0.97 |

All 36 runs were signed in (the final URL was never the sign-in page); CLS 0 to 0.004. Desktop meets the targets; **mobile does not meet LCP 2.5 s** (the same shared-bundle cause as PF-003). Administration is a desktop-first area, so this is a lower-priority limit than on the storefront.

* **Arabic (RTL)**, /admin and /admin/orders, 2 runs (`raw/r6-frontend-auth-ar-idle.json`): mobile LCP 4,992 ms / TBT 555 ms (dashboard); desktop LCP 1,229 ms / 1,195 ms, TBT 44-65 ms, CLS up to 0.011. The Arabic bundle transfers about 167 kB more (688 kB against 521 kB on mobile /admin, 654 against 486 kB on desktop; translation file); the worst Arabic figure is mobile /admin/orders LCP 5,621 ms; with 2 runs each median is a mean. Layout correctness in RTL is covered by the responsive and RTL specs in the Chromium suite (17.8), not by Lighthouse.
* **Browser memory** (desktop profile, 30 client-side route changes in 5 rounds, forced GC before each sample; `raw/r6-frontend-interaction-idle.json`): JS heap 4.5 MB at start, 5.9, 6.3, 6.5, 6.6 and 6.7 MB after each round, growth per round falling from 1.4 MB to 0.1 MB, DOM nodes 858 constant, listeners 65 constant. **No leak signal**; this is a short test, not a leak proof.
* **Interaction latency**, real mouse clicks (Event Timing): 317 events over 16 ms, **worst 56 ms** (INP target 200 ms). Client-side route change (click to network idle, minus 300 ms idle window), median: orders 103 ms, products 183, inventory 147, customers 146, coupons 54, dashboard 330 ms.
* **Under controlled backend load** (30 mixed users, 433 s, 936 req/s, API CPU 28 %, all statuses 200/201 except 10,342 409 business conflicts on add-to-cart as stock ran out; `raw/r6-frontend-under-load-mixed.json`, `raw/r6-frontend-auth-en-under-load.json`): desktop LCP 1,059 / 1,032 ms, desktop TBT 62 / 85 ms (idle 15 / 13), mobile TBT **1,005 / 1,121 ms** (idle 389 / 328), route changes 107 ms (coupons) to **1,242 ms (dashboard)**, worst Event Timing 48 ms, heap growth the same. **Confound:** the browser, the API, SQL Server and the load generator share one 4-core laptop, so the mobile TBT and route-change increases mostly measure CPU contention in the measuring browser; they are not a statement about a user's device. Backend latencies in that run: orders list p50 335 ms / p95 814 ms, product list p95 216 ms, place order p95 441 ms.

### 17.5 Firefox and WebKit

* **Firefox smoke (60 tests):** Round 5 result 59 passed, 1 failed (`checkout.spec.ts:67`, the intermittent payment-polling test T9-01 in `KNOWN_ISSUES.md`; passes alone). Classified **test flakiness at the browser-to-development-proxy hop** (DEC-102). Not re-run in Round 6 (the front-end code is unchanged since); counted as 59/60 plus one flaky pass, never as 60.
* **WebKit (54 of 60 passed in Round 5):** five failures were the console error "Importing a module script failed", one a 30 s timeout. **Control experiment, Round 6:** the same production build over plain `http://localhost` in Playwright WebKit, navigating five lazy routes by URL and three by client-side link: **0 module-import errors** (the only console errors were 404s for product pictures that do not exist in the scratch media folder, a test-data artefact; Firefox logged none, probably because it does not report failed images as console errors; not verified). Firefox: 0 errors. Conclusion: **ENVIRONMENT_LIMITED**; the failures are consistent with WebKit refusing dynamic module imports under the self-signed development certificate, and no application defect was found. This is an inference from the control, not a proof; the definitive test needs a trusted certificate (for example a locally trusted CA, which changes the machine's trust store and was not done). Failed or skipped tests are not counted as passed.

### 17.6 Prerender experiment (branch `exp/ssr-prerender`, commit `22de5e3`, not merged)

Reviewed again, not re-measured. Evidence: section 16.5. Cost: 12 files, +338/-92 lines, `@angular/ssr` added, a server-only HTTP interceptor to read translations from disk at build time, a home-page change to skip API calls on the server, a build step that needs the translation files, and a language caveat (a prerendered page is English; Arabic and Hebrew visitors get a corrected page only after JavaScript runs). Benefit: mobile LCP 4.5 to 3.9 s (target 2.5 s still missed), TBT unchanged or slightly worse, desktop LCP 1.3 to 0.8 s; **SEO benefit is real only for the home page's static text** (product and category routes stay client-rendered, and the product grid is not in the first HTML). Hydration mismatches were not logged by a production build, so correctness of hydration is not proven. **Assessment: the measured gain does not justify permanent adoption for a portfolio project** whose home page is not the SEO surface; reaching 2.5 s needs a smaller initial JavaScript budget, which SSR does not give. If search visibility ever matters, prerender product pages from a build-time catalog or use server rendering as a separate, owner-approved project. **Decision belongs to the owner (D2 in 17.13); the branch stays isolated.**

### 17.7 Administration order list: final assessment of the exact count

Unchanged from 16.3, re-checked against the Round 6 data: the unfiltered `COUNT(*)` reads about 611 pages from the narrowest index; the page itself costs 2 logical reads after `OrderListIndexes`. At 210,000 orders the orders list measured p50 335 ms and p95 814 ms at 30 mixed users on a shared laptop, and p95 966 ms at 60 saturating users (16.3). Every cheaper exact answer needs a schema addition (indexed view, counter table) and every other answer is an approximate or stale total; those were excluded, so **the optimization stops here**. Trade-off for the owner (D3 in 17.13): keep exact counts and accept about 0.8-1 s at saturating load on 200k orders, or approve an indexed view / counter table (exact, extra write cost on every order and a migration) or an estimated total (cheap, not exact, changes the page semantics).

### 17.8 Final regression on `57b09ed`

| Suite | Result |
|---|---|
| Backend `dotnet test ECommerce.sln` | **502 passed, 0 failed, 0 skipped** |
| Angular unit (clean install) | **249 passed** (40 files); lint clean; production build OK |
| Chromium, complete suite (administration, responsive, RTL, accessibility, payment, inventory, checkout, XSS) | **400 passed, 0 failed, 15 skipped** (24.3 min, `raw/r6-e2e-chromium-summary.txt`). Skipped are opt-in and not counted as passed |
| Reconciliation before the soak (33 rules, PerfAudit, 210,080 orders) | **33/33 ok** (`raw/r6-reconcile-before-soak.txt`) |
| Firefox / WebKit | not re-run; see 17.5 |
| Migration up/down | unchanged since 16.1 (no schema change in Round 6) |

### 17.9 120-minute endurance test (restarted from zero; the interrupted 22-minute partial of Round 5 is NOT included)

Setup: revision `57b09ed`, Release build in the Development environment, API on `http://localhost:5090` with **relaxed rate limits** (measurement only; the shipped defaults are tested in 16.7), database `ECommerce_Test_PerfAudit` (throwaway, `PerfTestDatabase=1`, identity proved by `guard.mjs` at start; `ECommerce_Dev` untouched), 60 closed-loop users (42 visitors, 15 customers, 3 administrators, default mix), wall time **7,208 s**. Nothing else heavy ran during the load (the machine was idle apart from the monitors). Launched by `tools/performance/run-soak120.sh`. Raw: `raw/r6-soak120-mixed.json`, `-resources.csv` (224 samples in the load window), `-db.json` (122 samples), `-sqlwaits.json`, `-reconcile.txt`, `-api.log`; chart `charts/r6-soak120-p95.svg`, `r6-soak120-resources.svg`.

| Measure | Result |
|---|---|
| Requests | **7,257,597** (7,001,070 x 200, 32,342 x 201, 224,185 x 409); **1,007 req/s** average |
| 5xx, 401, 429, timeouts, connection errors, dropped requests | **0** of each (the tool counts timeouts and errors under their own status keys; none appeared) |
| 409 responses (224,185) | `add to cart` 112,035, `quote` 110,883, `place order` 1,267, all on the customers' one hot variant. **Classified by endpoint and status as business-rule conflicts (cart quantity or stock limits) of the closed-loop design, not by error code: the tool does not record the code.** The tool's loop adds one unit per iteration to a cart that is ordered only 25 % of the time, and restocks that variant 444 times. Integrity is shown by the reconciliation below, not by the code |
| Orders created | **32,342**, and the database grew by that many (210,140 to 242,482 by the monitor's metadata counts; the reconciliation counts 60 fewer orders both before and after, 210,080 and 242,422, a constant offset between two counting methods) |
| Token refresh | 208 refreshes, **0 refresh failures, 0 retries after 401, 0 still unauthorized** (the tool refreshes before expiry; every session stayed valid for 2 hours) |
| Latency p50 / p95 / p99 (ms) | visitor list 20 / 185 / 309; search 102 / 267 / 420; detail 21 / 183 / 284; store 7 / 26 / 32; categories 10 / 45 / 82; customer me 40 / 83 / 139; cart 53 / 107 / 172; add to cart 154 / 298 / 425; quote 71 / 131 / 202; my orders 68 / 137 / 217; **place order 457 / 913 / 1,319**; admin dashboard 19 / 44 / **2,119**; admin product list 152 / 365 / 582; **admin orders list 610 / 1,357 / 1,878** |
| Uncached probe (twice a second) | 11,969 probes, max 1,429 ms, **9 above 1 s, 0 above 5 s** |
| Generator | event-loop delay p50 21 ms, p99 39 ms, max 90 ms: the generator itself did not stall |
| API process (224 samples) | working set 222-297 MB inside the load window (a 138 MB start-up sample precedes it; the quarter averages 282 and about 273 MB include some idle samples); private 57-190 MB (170 to 173 MB); threads 29-49; **handles 685 (start-up) to 1,411, slowly rising from about 1,285 at 1 minute to 1,400-1,411 at the end (about +120 over two hours, decelerating; after the load stopped, handles fell from about 1,405 to about 1,041 while the sampler kept running, which supports release when idle)**: harmless in size but **INCONCLUSIVE as to whether it is a leak**; free RAM never below 1,404 MB; committed memory at most 50.6 %; paging at most 1 %; no hardware guard aborted |
| Database growth | data files 456 to 520 MB (+64 MB for 32,342 orders and their rows), log 392 MB constant; 7 growing tables counted (`raw/r6-soak120-db.json`) |
| SQL Server memory | 172-478 MB in use |
| **Memory grants and waits** | **Queueing is real.** `RESOURCE_SEMAPHORE` (waiting for a query memory grant) was observed 2,775 times (waiting requests counted across the one-second samples; 966 of about 7,260 sampled seconds showed any wait); at most **46 queries waited at once for a grant (56 MB in total; nearly all ask for 1 MB each and are storefront search, count and lookup queries, the largest single request is 15 MB); the longest grant wait was 474 ms**; 511 of the 966 seconds with a wait had at least one pending grant. The longest wait of any type was 2.3 s, an update lock (`LCK_M_U`) on `InventoryItems` (restock and checkout contention on the one hot variant), not a memory grant. Other waits (observations): `LCK_M_U` 325, `WAIT_ON_SYNC_STATISTICS_REFRESH` 102, `RESOURCE_SEMAPHORE_QUERY_COMPILE` 19. Grant queueing is **not shown** to cause the admin orders list p95 of 1.36 s; that link is an untested hypothesis. It caused no error and no timeout |
| Connection pool (maximum 100) | **NOT MEASURED.** The database monitor looked for `SqlClient` sessions, but the application's sessions are named `EFCore/10.0.16 ...` (seen once, on the idle API after the run); the monitor is fixed for the next run but that fix is untested. Indirect evidence only: 0 errors or timeouts at 60 users, the API log at Warning level (`raw/r6-soak120-api.log`) holds one harmless warning for the whole run (the HTTPS-redirect port notice on the readiness probe): no exception, no error, no pool timeout |
| Reconciliation afterwards | **33/33 rules, 0 violations** on 242,422 orders (`raw/r6-soak120-reconcile.txt`; the script's own reconciliation step failed on a path-handling error, not on data, and was run by hand with the same command; the script is fixed) |

**Verdict: PASS for stability and integrity at 60 closed-loop users for two hours on this machine**: 0 responses of 5xx, 401, 429, timeout or connection error; 224,185 responses were 409, which the load design explains; **classified by error code in a short reproduction in section 18.1 (all stock or cart-state business conflicts)**; no drift in the API's working set; valid authentication throughout (with the refresh limit relaxed in this run; the default limit was verified in Round 5 on unchanged code; only 16 authenticated sessions took part); reconciliation clean. **Targets not met inside the run:** admin orders list p95 1,357 ms against 500 ms and admin dashboard p99 2.1 s (3 administrators looping without think time is far above a human use of the page; the exact count of 16.3 and 17.7). **Not proven:** capacity of a different machine, that the handle trend is flat, pool occupancy. The data set is synthetic and the generator shares the laptop with the API and SQL Server.

### 17.10 Verdicts after Round 6

PASS, FAIL, PARTIAL, NOT_TESTED, NOT_APPLICABLE, HARDWARE_LIMITED, ENVIRONMENT_LIMITED, INCONCLUSIVE. "Measured" means observed on this one 4-core, 8 GB laptop; it is not production capacity.

| Area | Verdict | Basis |
|---|---|---|
| Functional completeness | **PASS** | 502 backend, 249 Angular unit, 400 Chromium (15 opt-in skipped, not counted) on `57b09ed` |
| Backend performance | **PARTIAL / HARDWARE_LIMITED** | Measured: checkout about 125-130 orders/s sustained, 100/s distributed and 60/s hot for 5 min (Rounds 4 and 5), 1,007 req/s mixed for 2 h, uncached catalog ceiling about 380 req/s, cached 4,600-5,300 req/s. Targets missed: admin orders list p95 0.8-1.4 s at load, dashboard p99 2.1 s. Estimates (not measured): nothing is claimed beyond the tested range |
| Frontend performance | **PARTIAL** | Desktop meets targets on storefront and administration; mobile LCP 3.7-4.4 s (admin) and 4.5 s (home) against 2.5 s, TBT 200-550 ms |
| Database efficiency | **PASS with a documented limit** | Order-list indexes applied; page read 2 logical reads; exact COUNT needs about 600 pages; memory-grant queueing observed under load (17.9), its link to the list latency unproven |
| Data integrity | **PASS** | 33/33 reconciliation at 242k orders after 2 h; isolation tests |
| Authentication and authorization | **PASS** | refresh across 2 h with 0 failures; 401/403/404 matrix and customer isolation tests (8); rate-limit defaults verified in Round 5 |
| Concurrency correctness | **PASS** | oversell, coupon, cancellation, outbox races; two instances (16.8); outbox lease/timeout/cancellation tests. Delivery is **at least once** |
| Reliability | **PASS (2 h, 60 users) / PARTIAL** | no unexpected error in 2 h and 1 h; spike and overload recover; handle trend INCONCLUSIVE; pool occupancy NOT_MEASURED here; **measured in 18.2** (59-61 of 100, 3 min); 409 classified in 18.1; final verdicts in 18.4 |
| Security | **PARTIAL** | no Critical/High review finding; audit 0 through overrides with accepted compatibility risk (SE-001 mitigated, not closed upstream); real-host, secrets management, dependency scanning in CI still owed |
| Scalability | **PARTIAL / HARDWARE_LIMITED** | process-local caches and rate limiter: one instance only unless shared stores are added (by decision) |
| Browser compatibility | **PARTIAL** | Chromium 400/400 run; Firefox 59/60 plus one known flaky pass (not re-run); WebKit **ENVIRONMENT_LIMITED** (self-signed certificate; control experiment over HTTP clean) |
| Portfolio readiness | **PASS with stated limits** | evidence and limits documented |
| GitHub publication readiness | **Owner decision (D5: preparation approved, section 18.4)** | plan in `docs/handoff/GITHUB_AND_LIVE_DEMO_READINESS_PLAN.md`; no CI exists yet |
| Public deployment readiness | **NOT READY** | mail provider, real payment, secrets, real-host measurement, mobile LCP/TBT, shared limiter/cache, trusted-HTTPS WebKit run |
| 500,000-order experiment | **NOT_TESTED (by decision)** | optional; 242k orders reconciled; the 2-hour run already showed grant queueing, and a larger table would only repeat the exact-count finding |

### 17.11 Remaining limitations and their practical impact

1. Mobile LCP 3.7-4.5 s and TBT 200-550 ms on every route (shared framework chunk): visible on a slow phone, not on desktop. 2. Admin orders list about 0.8-1.4 s at saturating load on 200k+ orders (exact count; grant queueing is a possible, unproven contributor): fine for a few administrators, not for dozens at once. 3. Outbox delivery is at least once: a message can be sent twice after a crash or a hung provider; a real provider needs idempotency keys. 4. Handle count rose by about 120 in two hours: not a problem for a demo, unproven as flat. 5. Connection pool occupancy not measured. 6. Overrides carry an accepted compatibility risk for tools nobody runs in this project (`npm pack`, `ng update`). 7. WebKit needs a trusted certificate to be tested properly; real devices, native Arabic/Hebrew review and a screen reader remain deferred. 8. One instance only (process-local cache and limiter). 9. Everything measured on one laptop shared with the generator and SQL Server; no real-host measurement. 10. The 409 breakdown by error code was not recorded in the soak.

### 17.12 Commits of this round

`bb80243` outbox lease key and tests; the review-fix commit (lease clamp, strict idempotency assertions, guarded `measure-*` tools); `57b09ed` frontend tools, override review, readiness plan; the later commits are documentation, raw evidence and charts only. Final tested application revision: **`57b09ed`**.

### 17.13 Decisions required from the owner (**all six approved on 2026-12-21, see DEC-109 and section 18; the text below is the question as it was asked**)

* **D1.** Keep the npm `overrides` for now (recommended, with the CI checks in `DEPENDENCY_OVERRIDES.md`) or revert to the 19 audit findings.
* **D2.** Prerender: do not adopt (recommended) / adopt the home-page prerender (+0.7 s LCP, target still missed). The branch stays unmerged until you say.
* **D3.** Exact order count: keep (recommended) or approve an indexed view, a counter table or an estimated total.
* **D4.** Accept mobile LCP/TBT as a documented limitation for the portfolio (PF-002, PF-003) or open a bundle-size project.
* **D5.** GitHub: approve the plan, the repository name and visibility, which documents stay at the root, and whether raw performance data is published.
* **D6.** Whether the live demo is wanted (and the e-mail and payment decisions it needs).


## 18. Closure round (2026-12-21): evidence gaps resolved, official closure of the engineering performance audit

Not a new performance round. Owner decisions D1-D6 were approved (DEC-109). Application code is unchanged since `57b09ed`; the only tool change is that `tools/performance/mixed.mjs` now records the `code` field of every 409 (`conflictCodes` in its output). Raw evidence: `raw/r7-closure-*`.

### 18.1 The 224,185 HTTP 409 responses (resolves the open item of 17.9)

The soak's own per-endpoint counts (`r6-soak120-mixed.json`, `operations.customer`) already located them: `add to cart` 112,035; `quote` 110,883; `place order` 1,267 (the rest of the 224,185 is the sum of these three). The soak did not record the error code, so two short reproductions (same tool, same seed, same database `ECommerce_Test_PerfAudit`, same 60 users, a fresh API process) were run with the code recorded:

| Run | Endpoint | 409 count | Error code |
|---|---|---|---|
| 120 s | add to cart | 1,103 | `quantity_exceeds_stock` 1,103 |
| 120 s | quote | 1,075 | `cart_item_unavailable` 906; `cart_empty` 169 |
| 120 s | place order | 14 | `out_of_stock` 14 |
| 150 s | add to cart | 2,722 | `quantity_exceeds_stock` 2,722 |
| 150 s | quote | 2,708 | `cart_item_unavailable` 2,376; `cart_empty` 332 |
| 150 s | place order | 27 | `out_of_stock` 27 |

No 409 without a code, and no code that is not a stock or cart-state conflict, in 6,929 conflicts.

**Cause.** Every customer buys the same variant (id 2). The generator restocks 300 units every 15 s while 15 customer sessions (25% of 60 users) add one unit per loop and 25% of their loops order. The stock reaches zero within seconds of each restock; from then on the API correctly refuses (`quantity_exceeds_stock` on add, `cart_item_unavailable` on the quote of a cart whose line has no stock left, `cart_empty` after an order emptied the cart, `out_of_stock` when a competing order took the last unit between quote and placement). These are **expected business conflicts** produced by the workload design (a single hot variant), not application defects. In both reproductions 100% of the 409s fall in these four codes.

**Limits of this evidence.** The 224,185 of the original soak are classified by inference from the reproductions (same code, same workload, same generator, per-endpoint distribution of the same shape: add and quote about equal, place order a few percent (3.8% in the soak, 2.4-3.6% in the reproductions)), not by their own codes. The reproductions are 270 s in total, not 2 h. Reconciliation after the repro: 33 of 33 rules at 0 violations (`r7-closure-reconcile.txt`), and the soak's 33 of 33 stands. Verdict: **PASS (expected business conflict; classification by reproduction)**. No oversell: the stock rules of the reconciliation hold.

### 18.2 Pool occupancy (was NOT_MEASURED)

The monitor was corrected in Round 6 but never run. It was run now for 200 s under 60 users (`r7-closure-pool.json`, 20 samples every 10 s, SQL Server sessions of the API per database): **59-61 sessions throughout**, `running` 0 at every sample, `Max Pool Size=100` (so about 61% of the pool, never saturated, no pool wait observed at this load). The number tracks the number of simultaneously active users, as expected. Verdict: **PASS for a 3-minute window at 60 users; PARTIAL for the claim over 2 hours** (not repeated; the 2-hour run was not redone by decision).

### 18.3 Handle count (stays INCONCLUSIVE for a long-run leak)

The API (a fresh process) was sampled every 10 s across a 150 s load run and 70 s of idle (`r7-closure-handles.csv`; HandleCount, threads): idle before the run about 1,187-1,190; **plateau 1,266-1,283 during load (about +80-95; +10 over the last 120 s)**; **fell to 1,216-1,226 within 10 s of the load stopping** (threads 35 to 29-30). The shape (rises with the connections and sockets in use, plateaus, is released) is what a pool and keep-alive sockets do. A residual of about +30 over the starting value remained after two runs (JIT, caches, pool minimum), which this test cannot tell from a slow leak. **Not claimed: that no leak exists.** What is established: handles are bounded and released in the short term, and the 2-hour +120 was not accompanied by any memory growth (working set 222-297 MB, flat) or error. Remaining diagnostic if wanted, in the Phase 06 CI plan: a 30-minute soak on the final build with handle and `dotnet-counters` sampling.

### 18.4 Final verdicts (supersede 17.10 where they differ)

| Area | Verdict | Note |
|---|---|---|
| Functional completeness | PASS | |
| Data integrity / concurrency / authN and authZ | PASS | reconciliation 33/33 on 242k orders and again after the closure reproductions |
| Backend performance | PARTIAL / HARDWARE_LIMITED | targets measured on one shared laptop |
| Frontend performance | PARTIAL | desktop within target; **mobile LCP 3.7-4.5 s (target 2.5 s) and TBT 200-550 ms are not met**; accepted as a portfolio limitation by D4, **not marked as passed** |
| Admin order list under saturation | PARTIAL (accepted, D3) | p95 0.8-1.4 s against 500 ms at saturating load on 200k+ orders; exact count kept |
| Reliability | PASS (2 h, 60 users, 0 5xx/401/429/timeouts) with INCONCLUSIVE handle trend | 409s classified (18.1); pool measured over 3 min (18.2) |
| Security | PARTIAL | no Critical or High finding open; SE-001 **mitigated by compatible overrides, compatibility risk accepted (D1), not an upstream fix**; real-host controls, secrets management and CI scanning still owed |
| Browser compatibility | PARTIAL | Chromium 400 passed (15 opt-in skipped); Firefox 59/60 plus one known flaky pass (not re-run); WebKit ENVIRONMENT_LIMITED |
| Scalability | PARTIAL / HARDWARE_LIMITED | one instance only |
| Portfolio readiness | PASS with stated limits | |
| GitHub publication | **Preparation approved (D5); not published**; safety checks are in the Phase 06 plan | |
| Live demo | **Preparation approved (D6): synthetic data, simulated payment, no real e-mail; not deployed** | |
| Full production readiness | **NOT CLAIMED** | public deployment of real commerce stays NOT READY |
| 500,000-order experiment | NOT_TESTED (by decision) | |

### 18.5 Official closure

**The engineering performance audit is CLOSED as of 2026-12-21** (DEC-109), at final tested application revision `57b09ed` (unchanged application code), with the following conditions stated plainly:

* No unresolved material correctness or security defect: no Critical or High finding in three independent reviews; every Medium found was fixed; the 409s are expected conflicts; reconciliation clean.
* Unmet performance targets are **accepted limitations, not passes**: mobile LCP/TBT (D4), admin order list under saturation (D3).
* Nothing is waived: correctness and security requirements all hold; the accepted items are performance targets and a dev-tool dependency mitigation.
* Items deliberately left open and carried to Phase 06 (none blocks closure): Firefox re-run and WebKit over trusted HTTPS; a CI pipeline (dependency audit, tests, override checks); handle trend over a long run on the final build; real-host measurements; native Arabic/Hebrew review, real devices and a screen reader.
* This closure is **not** a production-readiness claim.

D1-D6 as approved are in 17.13 (all six; the recommended option in D1-D3, accept in D4, preparation in D5-D6).
