# Next Tasks

## To Finish Stage 02

1. Close other programs to free memory, then run in `e2e/`: `npx playwright test`. Running one file at a time (`npx playwright test auth-layout.spec.ts`) needs less.
2. Check that the header at 320px (Arabic, Hebrew) and the smaller sign-in picture resolve the failures in the [report](docs/reports/STAGE_02_REPORT.md).
3. Review the screenshots the run writes to `docs/reports/screenshots/stage-02/` and add them to the report.

## Owner

1. Confirm or change the [pending resolutions](DECISIONS.md#awaiting-owner-confirmation).
2. Approve Stage 01 and Stage 02.
3. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.
4. Approve starting Stage 03.

## Before Deployment

Real e-mail delivery, forwarded-header configuration for rate limiting behind a proxy, dedicated SQL logins, expired-session cleanup, and a fresh vulnerability check (the `tar` exception ends here).

## Still Needs a Person

Screen-reader testing, a full WCAG 2.2 AA audit, real devices and other browsers, and native review of Arabic and Hebrew.

## Later

Phase 05 (independent testing and review), Phase 06 (GitHub and deployment). Before a public demo: confirm whether it offers a demo administrator ([policy](docs/database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)), and revisit Angular 21's support window.

The legacy repository's privacy and exposed-credential cleanup remains a separate action under the owner's control.
