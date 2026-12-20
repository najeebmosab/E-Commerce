# Next Tasks

## Next

**Final GitHub repository review before the first push.** All nine implementation stages are closed (Stage 09: [closure](docs/reports/STAGE_09_CLOSURE_REPORT.md), DEC-103). Review the repository as a stranger would (name, description, README, history, settings, [readiness](docs/reports/STAGE_09_PORTFOLIO_READINESS.md) publication-day checklist), then decide the first push. Nothing is pushed or deployed; do not push, deploy, start Phase 05 or 06, or rewrite history unasked.

## Performance audit (in progress, see [docs/performance/PERFORMANCE_AUDIT.md](docs/performance/PERFORMANCE_AUDIT.md))

Done and committed locally: read ramp, SQL root cause (B1), list query fix, catalog output cache, oversell/coupon/cancel races, spikes, 30-minute soak, 20,000-order volume run. **Not done (section 6 of the audit):** normal-limit multi-address traffic, breaking point, payment-expiry races, sign-in under load, frontend under load, independent review, soak with token refresh. Owner decisions pending: review DEC-104; dashboard caching; forwarded headers; price aggregate.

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
