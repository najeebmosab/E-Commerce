# Next Tasks

## Next

**Prepare the Stage 09 plan** (integration, hardening, implementation closure; roadmap section "Stage 09") for owner approval: full E2E suite, accessibility and responsive passes, performance measurement including PF-001..PF-004 re-measurement, security checklist SEC-17–19 and SEC-21–23, log review, README and developer docs, no new features. Stage 08 is CLOSED (DEC-090). Do not start Stage 09 implementation, push or deploy without the owner's approval.

## Owner

1. Approve the Stage 09 plan when it is ready. PF-004 is accepted (DEC-090): no cache, no index; re-measure in the deployment environment ([closure](docs/reports/STAGE_08_CLOSURE_REPORT.md)).
2. To try it by hand: the gateway secret is already in the Api project's user secrets; the simulator is on in development; mail files go to `Email:Folder` (default `backend/src/ECommerce.Api/App_Data/mail`).
3. Decide on [PF-003](docs/reports/PERFORMANCE_FINDINGS.md) (largest paint) before public release.
4. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.

## At Every Stage Closure

Review [SE-001](docs/security/SECURITY_EXCEPTIONS.md) and the [performance findings](docs/reports/PERFORMANCE_FINDINGS.md).

## Optional Engineering

- Take the `Microsoft.Extensions.DependencyInjection.Abstractions` patch (10.0.16).
- Refuse `[null]` entries in the product options request ([observation](docs/reports/STAGE_06_SECURITY_REVIEW_REPORT.md#observations-not-changed)).
- Measure the response times of the inventory and Stage 07 endpoints.
- Coupon code guessing: a longer random code or an attempt counter ([SEC7-02](docs/reports/STAGE_07_SECURITY_REVIEW_REPORT.md)).
- Stage 04 observations without a change: [security](docs/reports/STAGE_04_SECURITY_REPORT.md#observations-no-change-made), [review](docs/reports/STAGE_04_REVIEW_REPORT.md#accepted-limits).

## Before Deployment

- SE-001 resolved, or a newly assessed release decision by the owner. Public deployment is not permitted otherwise.
- The host revalidates the translation files (`i18n/**`) or gives them a new name per release; a stale cached file would show keys for new texts.
- Sign-in, blocking time and largest paint measured on the deployment environment (PF-001, PF-002, PF-003).
- Keep the uploaded pictures (`Storage:Folder`) with the database in backups; run the SkiaSharp Linux library on the real host before relying on it.
- [Deferred verification](docs/testing/QUALITY_GATES.md#deferred-verification) items marked as blocking release.
- Real e-mail delivery (Stage 07 writes files only and writes nothing in Production), forwarded-header configuration for rate limiting behind a proxy, dedicated SQL logins, serving the frontend build from the API.
- A real payment provider and its own signing secret in the host's secret store (`Payments__GatewaySecret`, at least 32 characters); the sandbox simulator stays off outside development.
- Publish `3rdpartylicenses.txt` with the site ([notices](THIRD_PARTY_NOTICES.md)).

## Later

Stage 08 and 09, Phase 05 (independent testing and review), Phase 06 (GitHub and deployment). Before a public demo: confirm whether it offers a demo administrator ([policy](docs/database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)), and revisit Angular 21's support window.

The legacy repository's privacy and exposed-credential cleanup remains a separate action under the owner's control.
