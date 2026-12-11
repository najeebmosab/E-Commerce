# Next Tasks

## Owner

1. Review the [Stage 01 report](docs/reports/STAGE_01_FOUNDATION_REPORT.md), decide the licence and `tar` advisory questions in it, and approve the stage or name what to change.
2. Accept or change [PTD-11](DECISIONS.md#proposed-technical-decisions-awaiting-owner-review). Needed before the dashboard stage, not before Stage 02.
3. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.
4. Optional, before any data is entered: say whether `ECommerce_Dev` should keep the server's collation (`Arabic_CI_AS`) or use a specified one.
5. Approve starting Stage 02.

## Stage 02: Authentication

Not started. See the [roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md): Identity, JWT and rotating refresh tokens (DEC-045), password recovery with replay prevention verified (DEC-044), sign-in rate limits, authorization, and the guard on the admin area.

Things Stage 01 leaves for it:

- Manual transactions must go through EF's execution strategy (retry on failure is enabled).
- Dedicated SQL logins for runtime and migrations are still to be set up before deployment.
- Check each new ng-bootstrap component in Arabic and Hebrew.

## Still Needs a Person

Screen-reader testing, a full WCAG 2.2 AA audit, real devices and other browsers, and native review of Arabic and Hebrew.

## Later

Phase 05 (independent testing and review), Phase 06 (GitHub and deployment). Before a public demo: confirm whether it offers a demo administrator ([policy](docs/database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)), and revisit Angular 21's support window.

The legacy repository's privacy and exposed-credential cleanup remains a separate action under the owner's control.
