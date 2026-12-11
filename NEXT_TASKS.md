# Next Tasks

## Owner

1. Review the [Phase 03 report](docs/reports/PHASE_03_ARCHITECTURE_REPORT.md) and approve the architecture, or name what to change.
2. Accept or change the [proposed technical decisions](DECISIONS.md#proposed-technical-decisions-awaiting-owner-review) PTD-01 to PTD-10.
3. Before implementation (recommended): update the .NET 10 SDK and SQL Server 2022 to their latest patches.
4. Say which SQL Server instance development should use (`MSSQLSERVER` assumed).
5. Approve starting Phase 04, which includes initialising Git and installing project dependencies.

## Phase 04: Implementation

Not started. Follow the [roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md), beginning with Stage 01 (foundation). Each stage ends with an owner review.

## Still open from design

Screen-reader testing, a full WCAG 2.2 AA audit, real devices and other browsers, and native review of Arabic and Hebrew. They are covered by the [quality gates](docs/testing/QUALITY_GATES.md) or need a person.

## Later

Phase 05 (independent testing and review), Phase 06 (GitHub and deployment). Before a public demo: confirm whether it offers a demo administrator ([policy](docs/database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)).

The legacy repository's privacy and exposed-credential cleanup remains a separate action under the owner's control.
