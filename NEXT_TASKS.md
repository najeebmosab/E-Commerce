# Next Tasks

## Before Closing Stage 03

Run the complete tests once on the current revision: the run of 2026-12-12 was stopped for lack of memory ([what is left](docs/reports/STAGE_03_FINAL_CORRECTIONS_REPORT.md#verification)).

## Owner

1. **Look at Stage 03 again** ([what changed](docs/reports/STAGE_03_FINAL_CORRECTIONS_REPORT.md), [how to preview](docs/reports/STAGE_03_IMPLEMENTATION_REPORT.md#preview-locally), [observations](docs/reports/stage-03/DEFECT_REGISTER.md#observations-for-the-owner-not-classed-as-defects)), then approve its closure or ask for changes.
2. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.

After closure, Stage 04 (catalog) needs its own approval.

## At Every Stage Closure

Review [SE-001](docs/security/SECURITY_EXCEPTIONS.md) and the [performance findings](docs/reports/PERFORMANCE_FINDINGS.md).

## Optional Engineering

- Take the `Microsoft.Extensions.DependencyInjection.Abstractions` patch (10.0.16).
- Coverage tooling, planned for Stage 04 (needs approval for two packages).

## Before Deployment

- SE-001 resolved, or a newly assessed release decision by the owner. Public deployment is not permitted otherwise.
- The host revalidates the translation files (`i18n/**`) or gives them a new name per release; a stale cached file would show keys for new texts.
- Sign-in and blocking time measured on the deployment environment (PF-001, PF-002).
- [Deferred verification](docs/testing/QUALITY_GATES.md#deferred-verification) items marked as blocking release.
- Real e-mail delivery, forwarded-header configuration for rate limiting behind a proxy, dedicated SQL logins, serving the frontend build from the API.
- Publish `3rdpartylicenses.txt` with the site ([notices](THIRD_PARTY_NOTICES.md)).

## Later

Phase 05 (independent testing and review), Phase 06 (GitHub and deployment). Before a public demo: confirm whether it offers a demo administrator ([policy](docs/database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)), and revisit Angular 21's support window.

The legacy repository's privacy and exposed-credential cleanup remains a separate action under the owner's control.
