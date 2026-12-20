# Next Tasks

## Next

**Final GitHub repository review before the first push.** All nine implementation stages are closed (Stage 09: [closure](docs/reports/STAGE_09_CLOSURE_REPORT.md), DEC-103). Review the repository as a stranger would (name, description, README, history, settings, [readiness](docs/reports/STAGE_09_PORTFOLIO_READINESS.md) publication-day checklist), then decide the first push. Nothing is pushed or deployed; do not push, deploy, start Phase 05 or 06, or rewrite history unasked.

## Performance audit (round 3 in progress, see [docs/performance/PERFORMANCE_AUDIT.md](docs/performance/PERFORMANCE_AUDIT.md))

Done and committed locally (f8a45e8 to dec9cbe; round 3 results are in report section 14, round 4 results are in section 15): read ramp, SQL root cause, list query fix (O1), catalog cache with versioned key (O2), dashboard 30 s private cache, forwarded headers, auth under load, token-refresh harness, open-loop order throughput (30 s levels), 33/33 consistent volume dataset (20k orders), oversell/coupon/cancel races. Owner decisions of round 3: dashboard cache and O1/O2 approved subject to independent review; no new infrastructure or schema. **Remaining (round 3 order):** resource guards, independent reviewer, deterministic cache-race test, payment/reservation concurrency, Angular PF-002/PF-003, 30/60/120 min soaks, longer open-loop levels, remaining auth tests, 100k-order volume, multi-instance assessment, security (SE-001), final load, final regression, final report and charts. See the round-3 progress table at the end of the audit report.

## Owner

1. Final GitHub repository review before the first push (name and description, then the settings of DEC-101 after the push). Stage 09 is closed; no closure decision remains.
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
