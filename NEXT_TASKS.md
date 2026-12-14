# Next Tasks

## Next

**Owner review of Stage 05** ([report](docs/reports/STAGE_05_IMPLEMENTATION_REPORT.md), [screenshots](docs/reports/stage-05/screenshots/)). The stage is closed only with the owner's approval. Stage 06 starts only when the owner authorises it.

## Owner

1. Review Stage 05 and decide whether to close it. Optional: should a reused `clientRequestId` with different values be refused ([observation](docs/reports/STAGE_05_SECURITY_REVIEW_REPORT.md#observations-no-change-made))?
2. Decide on [PF-003](docs/reports/PERFORMANCE_FINDINGS.md) (largest paint) before public release.
3. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.

## At Every Stage Closure

Review [SE-001](docs/security/SECURITY_EXCEPTIONS.md) and the [performance findings](docs/reports/PERFORMANCE_FINDINGS.md).

## Optional Engineering

- Take the `Microsoft.Extensions.DependencyInjection.Abstractions` patch (10.0.16).
- Stage 07: extract the conditional stock update behind `IStockWriter` when order placement needs it ([report](docs/reports/STAGE_05_IMPLEMENTATION_REPORT.md#choices-made-while-building)).
- Measure the read latency of the inventory endpoints.
- Stage 04 observations without a change: [security](docs/reports/STAGE_04_SECURITY_REPORT.md#observations-no-change-made), [review](docs/reports/STAGE_04_REVIEW_REPORT.md#accepted-limits).

## Before Deployment

- SE-001 resolved, or a newly assessed release decision by the owner. Public deployment is not permitted otherwise.
- The host revalidates the translation files (`i18n/**`) or gives them a new name per release; a stale cached file would show keys for new texts.
- Sign-in, blocking time and largest paint measured on the deployment environment (PF-001, PF-002, PF-003).
- Keep the uploaded pictures (`Storage:Folder`) with the database in backups; run the SkiaSharp Linux library on the real host before relying on it.
- [Deferred verification](docs/testing/QUALITY_GATES.md#deferred-verification) items marked as blocking release.
- Real e-mail delivery, forwarded-header configuration for rate limiting behind a proxy, dedicated SQL logins, serving the frontend build from the API.
- Publish `3rdpartylicenses.txt` with the site ([notices](THIRD_PARTY_NOTICES.md)).

## Later

Phase 05 (independent testing and review), Phase 06 (GitHub and deployment). Before a public demo: confirm whether it offers a demo administrator ([policy](docs/database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)), and revisit Angular 21's support window.

The legacy repository's privacy and exposed-credential cleanup remains a separate action under the owner's control.
