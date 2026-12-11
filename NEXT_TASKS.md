# Next Tasks

## Owner

1. Decide the [open items](DECISIONS.md#awaiting-owner-confirmation) ([options and recommendations](docs/reports/audit/FINAL_VERIFICATION_REPORT.md#owner-decisions)).
2. Try the application, then approve Stage 01 and Stage 02.
3. Recommended (system-wide, so not done for you): update the .NET 10 SDK and runtime, and SQL Server 2022, to their latest patches.
4. Approve starting Stage 03.

## Optional Engineering

- Add coverage tooling and measure against the floors (needs approval for two packages).
- Take the `Microsoft.Extensions.DependencyInjection.Abstractions` patch (10.0.16).

## Before Deployment

Real e-mail delivery, forwarded-header configuration for rate limiting behind a proxy, dedicated SQL logins, serving the frontend build from the API, a performance run on the target machine, and a fresh vulnerability check (the `tar` exception ends here).

## Still Needs a Person

Screen-reader testing, a full WCAG 2.2 AA audit, real devices and other browsers, and native review of Arabic and Hebrew.

## Later

Phase 05 (independent testing and review), Phase 06 (GitHub and deployment). Before a public demo: confirm whether it offers a demo administrator ([policy](docs/database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)), and revisit Angular 21's support window.

The legacy repository's privacy and exposed-credential cleanup remains a separate action under the owner's control.
