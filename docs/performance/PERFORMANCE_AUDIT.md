# Performance Audit: Running Record

Resumable checkpoint. Revision under test: `9afbb1e` (main, clean tree at start). Environment: Windows 11, i5-8250U (4 cores / 8 threads), 7.9 GB RAM (about 1.0-1.7 GB free during runs), SQL Server 2025 (local, default instance, shared with the load generator and the API). Throwaway database `ECommerce_Test_PerfAudit` (500 products, 1,500 variants, from `tools/performance/catalog-data.sql`); `ECommerce_Dev` was never touched. API: Release build, plain HTTP on `localhost:5090`, rate limits raised through environment variables for this run only (the production limits are unchanged). Load generator: `tools/performance/load.mjs` (protocol level, closed loop). Raw results: `docs/performance/raw/`.

**None of these is a production figure.** Everything runs on one laptop: API, SQL Server and generator compete for the same 4 cores.

## State at resume

- No earlier audit checkpoint existed in the repository (the `docs/performance` folders were empty, no raw data, no reports). Nothing was "resumed"; the audit starts from the Stage 09 baseline ([report](../reports/STAGE_09_PERFORMANCE_REPORT.md)).
- Free RAM at start: 1.0 GB of 7.9 GB. All heavy runs are sequential, with a generator guard (abort below 250 MB free).

## Completed so far

| # | Test | Result | Raw |
|---|---|---|---|
| 1 | Read-only visitor mix, closed loop, 10 to 800 users, 20 s per step | Throughput plateaus at **about 260-310 requests/s** from 25 users upward; **0 errors** up to 800 users; latency grows linearly with users (Little's law): p95 86 ms at 10, 347 ms at 50, 837 ms at 100, 1.1 s at 200, 2.0 s at 400, 5.7 s at 800 | `raw/read-ramp-1.json` |
| 2 | Same, with an extra index `ProductVariants(ProductId, IsActive) INCLUDE (Price)` | Within noise (+5 % at most: 296-326 rps). **Rejected, index dropped.** | `raw/read-ramp-2-variant-index.json` |
| 3 | Oversell race: 150 customers, 40 in stock, every order sent twice with the same Idempotency-Key | **Exactly 40 orders**, stock 0, 110 `409 out_of_stock`, 40 replays answered `200` (no duplicate orders: 40 orders, 40 distinct keys); reconciliation **33 of 33 rules at 0 violations** | `raw/orders-oversell-1.json` |

## Finding B1: read capacity is bound by the machine's CPU, mostly SQL Server

Evidence (100 users, performance counters, 4 samples): whole machine 85-100 %; `sqlservr` 407-558 % (of 800 %); API (`dotnet`) 107-191 %; load generator 12-27 %. The generator used 2-3 % of the CPU and its event-loop delay stayed near 22 ms, so the plateau is the application stack, not the tool. Query statistics: the product-list queries (page, count, filtered, search) run at 3-15 ms of CPU each with 16-133 logical reads and degree of parallelism 1, that is CPU spent per query rather than I/O, and one list request issues several of them (page ids, count, hydration with 20-40 id parameters). Roughly 14 core-milliseconds per request in total.

Effect: about 300 requests/s on this laptop with a mixed catalog workload, with 8 concurrent connections of work per core. This is a laptop figure; the hardware, not the code path, sets the ceiling.

Not fixed: the cheap index did not help (test 2). Remaining options need owner approval because they change architecture: a short-lived response cache for public catalog reads (Stage 09 excluded caching), or a materialised price/stock column on `Products`. They are recorded as recommendations, not applied.

## Remaining (in order)

1. Authenticated mixed workload (browse, cart, quote) and order throughput with large stock (orders per second).
2. Spike, stress to breaking point, recovery time after overload.
3. Soak (memory and handle trend over a longer run).
4. Larger dataset (the dashboard script's 20,000 orders; larger catalog) and query timings.
5. Frontend (bundle and Lighthouse already in Stage 09; not repeated unless source changes).
6. Race tests beyond one hot variant: multi-line carts, coupon usage limit, cancel versus pay.
7. Independent review of scripts, final report, charts, `MAIN_AGENT_HANDOFF.md`.

## Tool notes

- `sqlcmd` needs `-I` (quoted identifiers) for the seed scripts and `-C -E` for the local server.
- Start the API from `backend/src/ECommerce.Api` (it finds its settings there). A start script with all environment variables is kept in the session scratchpad only (it contains throwaway keys).
- `tools/performance/top-queries.sql`, `dop.sql`, `idx.sql`, `plan.sql` are the profiling queries used.
