# Project Status

Last updated: 2026-12-11

**Current state:** Stage 01 (foundation) and Stage 02 (authentication) are **closed** (DEC-059). Stage 03 is [planned](docs/implementation/STAGE_03_PLAN.md) and **has not started**; it needs the owner's approval.

| Phase | Name | Status |
|---|---|---|
| 01 | Requirements & Scope | Closed ([report](docs/reports/PHASE_01_CLOSURE_REPORT.md)) |
| 02 | UI/UX Design | Closed, approved (DEC-027; [closure](docs/reports/PHASE_02C_CLOSURE_REPORT.md)) |
| 03 | Architecture & Database | Closed, approved with the Bootstrap amendment (DEC-040 to DEC-053; [closure](docs/reports/PHASE_03_CLOSURE_REPORT.md)) |
| 04 | Implementation | In progress ([roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md)) |
| 04 / Stage 01 | Project foundation | **Closed** 2026-12-11 ([closure](docs/reports/STAGE_01_CLOSURE_REPORT.md)) |
| 04 / Stage 02 | Authentication | **Closed** 2026-12-11 ([closure](docs/reports/STAGE_02_CLOSURE_REPORT.md)) |
| 04 / Stage 03 | Design system and shells | Planned, not authorised |
| 04 / Stages 04 to 09 | Features | Not started |
| 05 | Testing & Review | Not started |
| 06 | GitHub & Deployment | Not started |

## What Exists

- A running application with registration, sign-in, sessions, password recovery and Customer/Admin roles, in three languages. No shop features yet.
- Tests passing: 142 backend (run at `876f658`), 63 frontend and 169 browser (run at `7c10126`; the frontend has not changed since, and the 21 authentication browser tests were run again at `876f658`).
- The `ECommerce_Dev` database with the full schema.
- A local Git repository on `main`. No remote.

## Open Before Public Release

Closed stages do **not** mean ready to publish.

| Item | Record |
|---|---|
| High vulnerability in a development tool, **not fixed**; temporary exception | [SE-001](docs/security/SECURITY_EXCEPTIONS.md) |
| Sign-in p95 not consistently within 800 ms | [PF-001](docs/reports/PERFORMANCE_FINDINGS.md) |
| Blocking time over 300 ms on the temporary home page | [PF-002](docs/reports/PERFORMANCE_FINDINGS.md) |
| Native language review, screen reader, coverage, real devices, other browsers | [Deferred verification](docs/testing/QUALITY_GATES.md#deferred-verification) |
