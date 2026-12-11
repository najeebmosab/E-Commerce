# Project Status

Last updated: 2026-12-11

**Current state:** Stage 02 (authentication) is **implemented; browser verification is incomplete** ([report](docs/reports/STAGE_02_REPORT.md)). Stage 01 is implemented and verified but not officially closed. Stage 03 has not started.

| Phase | Name | Status |
|---|---|---|
| 01 | Requirements & Scope | Closed ([report](docs/reports/PHASE_01_CLOSURE_REPORT.md)) |
| 02 | UI/UX Design | Closed, approved (DEC-027; [closure](docs/reports/PHASE_02C_CLOSURE_REPORT.md)) |
| 03 | Architecture & Database | Closed, approved with the Bootstrap amendment (DEC-040 to DEC-053; [closure](docs/reports/PHASE_03_CLOSURE_REPORT.md)) |
| 04 | Implementation | In progress ([roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md)) |
| 04 / Stage 01 | Project foundation | Implemented and verified, awaiting approval |
| 04 / Stage 02 | Authentication | Implemented, browser verification incomplete |
| 04 / Stages 03 to 09 | Features | Not started |
| 05 | Testing & Review | Not started |
| 06 | GitHub & Deployment | Not started |

## What Exists

- A running application with registration, sign-in, sessions, password recovery and Customer/Admin roles, in three languages. No shop features yet.
- Tests: 135 backend and 59 frontend pass. Of 150 browser tests, the last full run passed 95, failed 34 and did not run 21; it was stopped by low memory.
- The `ECommerce_Dev` database with the full schema (unchanged by Stage 02).
- A local Git repository on `main`. No remote.

## Waiting on the Owner

1. Allow the browser tests to be run again, with memory freed on the machine.
2. Confirm or change the [pending resolutions](DECISIONS.md#awaiting-owner-confirmation): licences, the `tar` exception, PTD-11.
3. Approve Stage 01 and, once verification is complete, Stage 02.
