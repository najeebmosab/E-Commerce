# Next Tasks

## Next

**Prepare and review Stage 07: Checkout, Orders, Coupons and Payments.** The plan is written (`docs/implementation/STAGE_07_PLAN.md`, 2026-12-18) and waits for the owner's review and answers to D1 to D3. **Stage 07 is not started**, and nothing is built until the owner authorises it.

Stage 06 is closed at `a0d0216` ([closure](docs/reports/STAGE_06_CLOSURE_REPORT.md)). The owner reviewed the running application and created a customer account (DEC-077).

## Owner

1. Review the Stage 07 plan once it is prepared, and say whether implementation may begin.
2. Decide on [PF-003](docs/reports/PERFORMANCE_FINDINGS.md) (largest paint) before public release.
3. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.

## At Every Stage Closure

Review [SE-001](docs/security/SECURITY_EXCEPTIONS.md) and the [performance findings](docs/reports/PERFORMANCE_FINDINGS.md).

## Optional Engineering

- Take the `Microsoft.Extensions.DependencyInjection.Abstractions` patch (10.0.16).
- Refuse `[null]` entries in the product options request ([observation](docs/reports/STAGE_06_SECURITY_REVIEW_REPORT.md#observations-not-changed)).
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
