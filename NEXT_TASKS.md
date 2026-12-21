# Next Tasks

## Next

**Phase 06, GitHub and Deployment (Gates 1-4 complete: the repository is public and CI is green on GitHub; Gate 5, the live demo, NOT started).** Next: the owner decides on Gate 5 (host, demo-administrator policy, demo-mode code change), on the eight open Dependabot pull requests (none merged; review one by one), and on whether the six commits with a `Claude-Session` trailer stay as they are (a rewrite needs a force push, not done). Gate 4 report: [docs/handoff/PHASE_06_GATE_4_REPORT.md](docs/handoff/PHASE_06_GATE_4_REPORT.md). Gate 1 report: [docs/handoff/PHASE_06_GATE_1_REPORT.md](docs/handoff/PHASE_06_GATE_1_REPORT.md). The engineering performance audit is closed (DEC-109). Follow [docs/handoff/PHASE_06_EXECUTION_PLAN.md](docs/handoff/PHASE_06_EXECUTION_PLAN.md): Gate 1 repository safety (history secret scan with gitleaks, author name and e-mail decision, branches, root layout), Gate 2 README, screenshots, architecture and a public performance summary that states the limits first, Gate 3 CI (including the overrides checks), Gate 4 publication, Gate 5 live demo (synthetic data, simulated payments, no real e-mail, demo administrator policy). Every gate stops for the owner's explicit approval; Gates 1-4 are done, nothing is deployed. Superseded text below that mentions the Stage 09 "final review" is historical.

## Business showcase review (2026-12-21)

The owner reviews the pull request `docs/realistic-business-showcase` (screenshots, user guide, business workflows, README) and approves or requests changes. **Merge only after explicit approval.** Open decisions: whether the December 2026 catalogue and initial-stock dates should stay as they are; whether the local demo-customer credentials file and the throw-away verification databases may be deleted. Gate 5 remains not started.

## Performance audit (round 3 in progress, see [docs/performance/PERFORMANCE_AUDIT.md](docs/performance/PERFORMANCE_AUDIT.md))

Done and committed locally (f8a45e8 to dec9cbe; round 3 results are in report section 14, round 4 results are in section 15): read ramp, SQL root cause, list query fix (O1), catalog cache with versioned key (O2), dashboard 30 s private cache, forwarded headers, auth under load, token-refresh harness, open-loop order throughput (30 s levels), 33/33 consistent volume dataset (20k orders), oversell/coupon/cancel races. Owner decisions of round 3: dashboard cache and O1/O2 approved subject to independent review; no new infrastructure or schema. **Remaining (round 3 order):** resource guards, independent reviewer, deterministic cache-race test, payment/reservation concurrency, Angular PF-002/PF-003, 30/60/120 min soaks, longer open-loop levels, remaining auth tests, 100k-order volume, multi-instance assessment, security (SE-001), final load, final regression, final report and charts. See the round-3 progress table at the end of the audit report.

## Owner

1. Done in Gate 4: the repository was published and its settings applied. Open: the Dependabot pull requests and the Gate 5 decisions above.
2. PF-002 (blocking time on the home page and product list): investigated in the closure round and documented as an accepted portfolio limitation with PF-003 (the Stage 04 baseline does not reproduce; about +110 ms is real; no safe small fix). PF-003 was decided on 2026-12-19 (documented limitation, target kept). Both are re-measured on the real host before any public deployment.
3. Before publishing the repository: the author name and e-mail in the 104 commits, repository settings, and the demo-administrator policy.
4. Whether a public deployment is wanted; if so, the "Before Deployment" list below applies.
5. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.

## At Every Stage Closure

Review [SE-001](docs/security/SECURITY_EXCEPTIONS.md) and the [performance findings](docs/reports/PERFORMANCE_FINDINGS.md).

## Optional Engineering

- Take the `Microsoft.Extensions.DependencyInjection.Abstractions` patch (10.0.16).
- Measure the response times of the inventory and Stage 07 endpoints.
- Coupon code guessing: a longer random code or an attempt counter ([SEC7-02](docs/reports/STAGE_07_SECURITY_REVIEW_REPORT.md)).
- Stage 04 observations without a change: [security](docs/reports/STAGE_04_SECURITY_REPORT.md#observations-no-change-made), [review](docs/reports/STAGE_04_REVIEW_REPORT.md#accepted-limits).

## Before Deployment

- SE-001 (and the Stage 09 `semver` finding) resolved, or a newly assessed release decision by the owner. Public deployment is not permitted otherwise. Do not move to Angular 22 only for this; it does not remove the path.
- The host revalidates the translation files (`i18n/**`) or gives them a new name per release; a stale cached file would show keys for new texts.
- Sign-in, blocking time and largest paint measured on the deployment environment (PF-001, PF-002, PF-003).
- Keep the uploaded pictures (`Storage:Folder`) with the database in backups; run the SkiaSharp Linux library on the real host before relying on it.
- [Deferred verification](docs/testing/QUALITY_GATES.md#deferred-verification) items marked as blocking release.
- Real e-mail delivery (Stage 07 writes files only and writes nothing in Production), forwarded-header configuration for rate limiting behind a proxy, dedicated SQL logins, serving the frontend build from the API.
- A real payment provider and its own signing secret in the host's secret store (`Payments__GatewaySecret`, at least 32 characters); the sandbox simulator stays off outside development.
- Publish `3rdpartylicenses.txt` with the site ([notices](THIRD_PARTY_NOTICES.md)).

## Later

Phase 05 (independent testing and review), Phase 06 (GitHub and deployment). Server-side rendering for LCP, if the owner wants it. Before a public demo: confirm whether it offers a demo administrator ([policy](docs/database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)), and revisit Angular 21's support window.

The legacy repository's privacy and exposed-credential cleanup remains a separate action under the owner's control.

## Performance audit round 3: still owed

60- and 120-minute soaks on the fixed build, 100k-order dataset, 5-15 minute open loop at 100/s and 60/s hot, final load/spike/recovery set, charts, second independent review of the Round 3 changes (outbox claim, order-list memory-grant fix, exception handler, frontend), Firefox/WebKit/admin browser suites. See section 14 of the performance audit.

## Performance audit round 4: still owed (owner decisions marked)

Done in round 4: database identity proof, order-list indexes (migration `OrderListIndexes`) and query rewrite, outbox lease hardening, 60-minute soak, 5-minute open loops at 100/s and 60/s hot, 171k-order database, full Chromium suite (400 passed, 15 skipped). Not done: 120-minute soak; 500k orders; stress/spike/recovery and default-rate-limit runs on the final revision; multi-instance re-run after the outbox change; SSR/prerender experiment (owner decision to adopt); admin-route Lighthouse and browser memory; Firefox/WebKit; two-customer order-list isolation test; independent review of the round-4 fixes; SE-001 (no compatible fix). Owner decisions: apply migration `OrderListIndexes` to `ECommerce_Dev` when ready; accept or change the admin orders list target at saturating load; whether to approve SSR work.

## Round 5 resume (HISTORICAL; superseded by "Round 6" below)

**State.** Branch `main`, nothing pushed. Report: `docs/performance/PERFORMANCE_AUDIT.md` section 16 (16.1 to 16.14). Experiment branch `exp/ssr-prerender` (worktree `C:\Dev\e-ecommerc-ssr-exp`, has its own `node_modules`; not merged). Databases kept: `ECommerce_Dev` (migrated to `OrderListIndexes`, 2 orders, backup `ECommerce_Dev_pre_OrderListIndexes.bak` in the SQL Server default backup folder), `ECommerce_Test_PerfAudit` (201,486+ orders, mark `PerfTestDatabase=1`), `ECommerce_Test_PerfVolume`, `ECommerce_Test_E2E`, `ECommerce_Test_MigCheck` (scratch for the migration up/down check, may be dropped).

**Done in Round 5:** customer isolation tests (5); review fixes M1/M2/M3 of the Round 4 review; `OrderListIndexes` applied to Dev; npm overrides (audit 0, build, lint, 249 unit); prerender experiment measured; default-rate-limit run; two-instance re-run; stress, spike, overload and recovery; reconciliation 33/33 on 201,486 orders; backend 495 passed; Chromium 400 passed / 15 skipped; Firefox 59/60 (1 flaky, passes alone); WebKit 54/60 (environmental, not counted as passed); second independent review (report 16.13).

**Interrupted, must restart from zero:** the 120-minute soak (stopped at about 22 min; `raw/soak120-*` are partial and are not a result). Command: start the perf API (scratchpad `startapi-raw2.sh`, relaxed limits, PerfAudit), then `PERF_DB=ECommerce_Test_PerfAudit node tools/performance/mixed.mjs --vus 60 --seconds 7200 --pid <apiPid> --out docs/performance/raw/soak120-mixed.json` with `sample-process.sh` and `sql-waits.mjs`; use the DEFAULT mix (the share options are percentages). Reconcile afterwards with `tools/reconciliation/reconcile-orders.sql`.

**Remaining, priority order:** (1) restart the 120-minute soak; (2) a regression test for the per-send outbox timeout (make `ClaimLease` injectable); (3) extra isolation tests (idempotency-key replay across customers, cart isolation, identical-timestamp tie-break); (4) record `--continue` in the open-loop output; (5) Lighthouse on administration routes, browser memory and interaction latency; (6) decide on prerender/SSR (owner); (7) WebKit full run on a non-self-signed host; (8) final re-review after (1)-(4); (9) optional 500k orders (not required).

**Owner decisions needed:** accept prerender of the home page (about 0.7 s LCP gain, target still unmet) or drop it; accept admin orders list p95 966 ms at saturating load or approve a structural change to the total count; whether to keep the npm `overrides` long term; GitHub publication.

**Rules unchanged:** local synthetic perf databases only, never load `ECommerce_Dev`, no push/merge/deploy, stop only own processes by PID, commit messages end with the two attribution lines.

## Round 6 (2026-12-21): done, and what is left

**Done:** outbox timeout, lease, cancellation and retry tests (4 new); three more customer-isolation tests; override review (`docs/security/DEPENDENCY_OVERRIDES.md`); clean install, build, lint, 249 unit; authenticated admin Lighthouse, memory and interaction measurements, with and without backend load; WebKit control experiment; prerender assessment; order-count assessment; the 120-minute soak restarted and completed; backend 502 and Chromium 400 on `57b09ed`; third independent review and its fixes; charts `r6-*.svg`; GitHub and live-demo readiness plan (`docs/handoff/GITHUB_AND_LIVE_DEMO_READINESS_PLAN.md`, not executed).

**Not done:** 500k-order experiment (optional, skipped); Firefox/WebKit re-run on a trusted certificate; connection-pool occupancy (monitor fixed, not re-run); soak 409 breakdown by error code; a CI workflow; real-host measurement.

**Owner decisions (report 17.13):** D1 keep overrides, D2 prerender, D3 exact count, D4 mobile LCP limitation, D5 GitHub plan, D6 live demo.

**Rules unchanged:** local synthetic perf databases only, never load `ECommerce_Dev`, no push/merge/deploy, stop only own processes by PID, commit messages end with the two attribution lines.
