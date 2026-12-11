# Performance Audit

2026-12-11. Targets from [QUALITY_GATES.md](../../testing/QUALITY_GATES.md).

## Verdict: FAIL on two targets (sign-in p95, borderline; blocking time), the others met or not yet applicable

## Conditions

Development laptop (i5-8250U, 8 GB), Windows 11, SQL Server on the same machine, other applications open (1.5 to 2.2 GB free). Release API. Production Angular build served by a small local server with gzip and a proxy to the API, because the API does not serve the frontend yet. Test database with a few hundred accounts, **not** the 500-product data set. 200 requests per endpoint after 20 warm-up, 10 concurrent.

## API

Final revision:

| Request | p50 | p95 | max | Target p95 |
|---|---|---|---|---|
| `GET /health` | 22 ms | 45 ms | 79 ms | ≤ 500 |
| `GET /me` | 15 ms | 29 ms | 37 ms | ≤ 500 |
| `POST /auth/refresh` | 14 ms | 20 ms | 26 ms | ≤ 500 |
| `POST /auth/login`, one at a time (n=50) | 191 ms | 208 ms | 213 ms | ≤ 800 |
| `POST /auth/login`, 10 concurrent | 592 ms | **794 ms** | 1127 ms | ≤ 800 |
| `POST /auth/register`, 10 concurrent (n=100) | 613 ms | 845 ms | 1175 ms | none set |

Sign-in p95 in the three runs: **898, 1020, 794 ms**. The time is password hashing (210,000 iterations) on a four-core laptop. Lowering it weakens password storage, so it was not changed.

Start to ready: 3.7, 2.5, 2.5 s. Memory: 124 MB working set idle, 203 MB after the load.

## Frontend

Chromium, 390×844, 150 ms latency, 1.6 Mbit/s, CPU slowed 4×, cold cache, median of 3. **This is not Lighthouse.**

| Page | LCP | Layout shift | Blocking time |
|---|---|---|---|
| `/sign-in` | 3.01 s | 0.000 | 834 ms |
| `/` (temporary screen) | 3.61 s | 0.000 | 1228 ms |
| `/register` | 2.96 s | 0.000 | 731 ms |

| Target | Result |
|---|---|
| Initial JavaScript ≤ 300 KB compressed | **Met**: about 120 KB of script transferred; initial bundle 97 kB |
| Admin code downloaded by a shopper: 0 bytes | **Met** |
| Layout shift ≤ 0.1 | **Met** |
| LCP ≤ 2.5 s on product list and detail | Not applicable: those pages do not exist. The figures above would miss it |
| Total blocking time ≤ 300 ms | **Not met** in this lab setup |
| SQL commands per list request | Not applicable: no list endpoints |

Reload of the account page: 30 requests, none repeated; API calls are one refresh and one `/me`. Transferred per page: script 117–120 KB, styles 49 KB, font 30 KB, picture 32 KB.

Development server first build: 4.5 s. Production build: 5 to 8 s.

## Changed

The sign-in picture, 264 KB → 33 KB (D-012): sign-in LCP 5.03 s → 3.01 s. Nothing else was optimised.

## Memory

After 150 page changes the DOM stays at 146 nodes and the heap at 4.9 MB: no leak found.
