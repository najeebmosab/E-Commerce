# Performance Findings

Open items against the [targets](../testing/QUALITY_GATES.md#performance-targets). Targets have not been changed. Earlier measurements are in the [performance audit](audit/PERFORMANCE_AUDIT_REPORT.md) and are not replaced by anything here.

| ID | Measure | Target | Latest | State |
|---|---|---|---|---|
| PF-001 | Sign-in, p95, 10 concurrent | ≤ 800 ms | 898, 1020, 794 ms (three runs) | **FAIL**: not consistently met |
| PF-002 | Total Blocking Time, Lighthouse | ≤ 300 ms | Stage 03: home 7, sign-in 0 and 18, register 28 and 47 | Met on the development laptop; still to measure on the deployment environment |
| PF-003 | Largest Contentful Paint | ≤ 2.5 s on product list and detail | 4.01 to 4.20 s on Stage 03 pages | NOT APPLICABLE yet; a risk to watch |

All measured on the development laptop (i5-8250U, 8 GB). None is a production figure. PF-001 and PF-002 **must be measured on the deployment environment before public release** (DEC-057, DEC-058).

## PF-001 Sign-in speed

**Hashing as built, verified 2026-12-11:** ASP.NET Core Identity, PBKDF2-HMAC-SHA512, **210,000 iterations**, 16-byte salt. Set in `Infrastructure/Identity/AccountsRegistration.cs`; read back from all 21 password hashes in the test database. It is not reduced (DEC-057).

| Measurement | p95 |
|---|---|
| One sign-in at a time | 208 ms |
| Ten at once, three runs | 898, 1020, 794 ms |

**Investigation.** Each sign-in verifies the password exactly once (an unknown e-mail verifies a decoy hash, so both take the same time), and nothing is re-hashed. The time is CPU-bound hashing queuing on four cores. No change to the code would shorten it without weakening the protection or making unknown and known e-mails distinguishable.

**Plan.** Measure on the deployment environment with the same method (200 requests, 10 concurrent, 20 warm-up). If still over 800 ms, the first remedy is more CPU for the API; changing the target or the hashing cost is an owner decision.

## PF-002 Blocking time

### The earlier figure measured something else

The audit reported 731 to 1228 ms. Its script added up **every** long task from the start of navigation. Total Blocking Time counts only those **after First Contentful Paint**. Repeating that script with the split, nine runs on three pages: 602 to 2067 ms in total, of which **0 ms after First Contentful Paint**. The work is real, but it happens while the screen is still blank, so it shows up as a late first paint (PF-003), not as an unresponsive page.

### Lighthouse, 2026-12-11

The method named in the quality gates: Lighthouse 12.8.2, mobile preset (simulated slow 4G, 4× CPU), cold cache, three runs, median. Production frontend build behind a local gzip server, Release API, Playwright's Chromium. Lighthouse ran from a temporary folder; it is not a project dependency.

| Page | Blocking time, runs | Median | FCP | LCP | Layout shift | Score |
|---|---|---|---|---|---|---|
| `/sign-in` | 0, 0, 0 | **0 ms** | 3.43 s | 3.96 s | 0.000 | 80 |
| `/register` | 0, 0, 30 | **0 ms** | 3.45 s | 4.01 s | 0.000 | 80 |
| `/` (temporary screen) | 384, 118, 318 | **318 ms** | 3.58 s | 4.18 s | 0.001 | 71 |

### Causes

| Candidate | Finding |
|---|---|
| JavaScript execution and Angular start-up | The main cost. The two largest shared chunks (184 and 98 kB uncompressed: framework and libraries) take most of the script time on a CPU slowed four times |
| Rendering | The temporary home screen has the longest single task (about 1.2 to 1.5 s in the traced runs), with style and layout the largest part of its main-thread work (876 ms in one Lighthouse run) |
| Third-party code | None: every request goes to the application's own origin |
| Asset loading | 31 to 37 requests before the page settles; delays first paint, does not block the main thread |
| The development machine | Noisy: Lighthouse's own speed index for the machine ranged from 598 to 1480 between runs, and the home page from 118 to 384 ms |

### No code change

The only page over the target is the temporary foundation screen, which Stage 03 and Stage 04 replace. Shortening start-up would mean restructuring how the application boots, which is not a small correction.

### Plan

| When | Check |
|---|---|
| Stage 03 | Lighthouse on the new shells and sign-in pages, same method; compare with the table above. The component gallery must not be in the production bundle |
| Stage 04 | Lighthouse on product list and detail (both this target and LCP apply) |
| Stage 09 and before deployment | All pages, on the deployment environment. Public release needs the result, met or explicitly re-decided by the owner |

## PF-003 First paint

Nothing is painted until Angular has started, so LCP is about 4 s in Lighthouse's slow-phone profile. The 2.5 s target applies to product list and detail, which do not exist, but they would miss it if built on today's start-up. Candidates to try in Stage 03 and 04, each kept only if measurement shows a gain: a static header and background in `index.html`, preloading the translation files and the two fonts used first.

## Stage 03, 2026-12-11: before and after

Same method as above, same laptop, measured one after the other. "Before" is the production build of `6af36b6` (end of Stage 02); "after" is Stage 03. Three runs per page, median.

| Page | Blocking time | First paint | Largest paint | Score |
|---|---|---|---|---|
| `/` | 169 → 7 ms | 3.61 → 3.31 s | 4.08 → 4.01 s | 77 → 80 |
| `/sign-in`, first pass | 0 → 18 ms | 3.38 → 3.30 s | 3.88 → 4.16 s | 81 → 79 |
| `/sign-in`, second pass, order reversed | 0 → 0 ms | 3.37 → 3.30 s | 3.92 → 4.12 s | 81 → 80 |
| `/register`, first pass | 0 → 47 ms | 3.37 → 3.32 s | 3.85 → 4.20 s | 81 → 79 |
| `/register`, second pass, order reversed | 0 → 28 ms | 3.39 → 3.31 s | 3.86 → 4.16 s | 81 → 79 |

Administration needs a session, so Lighthouse was not used. A Playwright script with the same slow-phone throttling and a session stubbed in the browser, five runs: first paint 2648 → 2744 ms, blocking time after first paint 0 → 0 ms. These numbers are comparable with each other, not with Lighthouse's.

Initial bundle: 394.33 → 400.61 kB (97.27 → 97.34 kB transferred). No size-budget warning. The component gallery is not in the build.

**Largest paint on sign-in and register is 0.2 to 0.3 s later, in both passes.** The element is the same picture. These pages now load about 4.5 kB more in their deferred parts (the new navigation and shared form components) and one request is arranged differently; that does not obviously account for the whole difference, and the cause was not established. No target applies to these pages. To look at again in Stage 04, together with PF-003.

The home page's blocking time improved because the temporary screen it measured is gone, not because start-up changed.

## Stage 03 final corrections, 2026-12-12

Same method, same laptop. "Before" is the production build of `f1842a2`; "after" is the corrected build. Medians of three runs. The baseline and the fixes without the preload were measured in two rounds in alternating order (both rounds agreed within 0.1 s; the table shows the first), the final build once.

| Page | Blocking time | First paint | Largest paint |
|---|---|---|---|
| `/` | 0 → 0 ms | 3.29 → 3.36 s | 3.96 → 3.96 s |
| `/sign-in` | 9 → 50 ms | 3.29 → 3.37 s | 4.12 → 3.85 s |
| `/register` | 28 → 52 ms | 3.29 → 3.37 s | 4.12 → 3.85 s |

| Change | Measured effect |
|---|---|
| Translation recovery and dialog messages | One more start-up request, about 1.8 kB compressed (97.34 → 99.16 kB). First paint 0.06 to 0.10 s later, largest paint unchanged |
| **Kept:** account pages preload their picture | Largest paint about 0.3 s earlier on sign-in and register. Blocking time higher but far within 300 ms |
| **Rejected:** preload the translation files | No gain measured |

PF-003 stays **open**: about 3.9 s is still far from 2.5 s, which will apply to the product pages. Next check in Stage 04.

### Owner decision, 2026-12-12 (DEC-062)

The loading performance is accepted for Stage 03; no further optimisation in this stage. The findings are **not** resolved: PF-001, PF-002 and PF-003 stay, to be verified on the deployment environment before public release.
