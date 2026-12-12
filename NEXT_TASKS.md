# Next Tasks

## Stage 04 Remaining Tasks

Recorded at the end of 2026-12-12. Start with task 1.

1. **Product picture colour associations**: tie the side, top and close-up views of the 141 added products to their first colour, so they do not show for another colour (`tools/demo-catalog/build.mjs`).
2. **Clipped picture shadows**: fade the floor shadow before the edge of the picture (`tools/demo-catalog/engine.mjs`).
3. **Responsive picture sizes and thumbnails** ([PF-004](docs/reports/PERFORMANCE_FINDINGS.md)): a change to the approved design, **needs the owner's approval first**.
4. **Product edit button on phones** (S4-07, [register](docs/reports/STAGE_04_DEFECTS.md)).
5. **Brand filter panel**: long with 15 brands; price and availability fall below the fold.
6. **Picture-related rate limits**: the public limit of 300 requests a minute counts pictures ([observation](docs/reports/STAGE_04_SECURITY_REPORT.md#observations-no-change-made)).
7. **Focused regression tests** for what tasks 1 to 6 change.
8. **Prepare Stage 04 for official closure**: update the reports and gates; closing needs the owner's approval.

Tasks 1 and 2 change pictures already in `ECommerce_Dev`. Putting the corrected ones there means **removing and re-uploading pictures of the 141 added products, which the owner has not approved**: ask before doing it. `expand-demo` leaves existing products alone, so it does not replace pictures by itself; that step still has to be written. The nine original products are not to be touched.

## Owner

1. After the tasks above, review Stage 04 ([report](docs/reports/STAGE_04_IMPLEMENTATION_REPORT.md), [screenshots](docs/reports/stage-04/screenshots/), [expanded catalog](docs/reports/demo-catalog/REPORT.md)) and decide whether to close it.
2. Decide on [PF-003](docs/reports/PERFORMANCE_FINDINGS.md) (largest paint).
3. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.

Stage 05 does not start without approval.

## At Every Stage Closure

Review [SE-001](docs/security/SECURITY_EXCEPTIONS.md) and the [performance findings](docs/reports/PERFORMANCE_FINDINGS.md).

## Optional Engineering

- Take the `Microsoft.Extensions.DependencyInjection.Abstractions` patch (10.0.16).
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
