# Project Status

Last updated: 2026-12-12

**Current state:** Stages 01 and 02 are **closed** (DEC-059). Stage 03 (design system and shells, DEC-060) had a first manual review by the owner; the problems found are [fixed and verified](docs/reports/STAGE_03_FINAL_CORRECTIONS_REPORT.md) (DEC-061, DEC-062). Its [closure report](docs/reports/STAGE_03_CLOSURE_REPORT.md) is **awaiting the owner's official approval**; it is not closed. Stage 04 has not started.

| Phase | Name | Status |
|---|---|---|
| 01 | Requirements & Scope | Closed ([report](docs/reports/PHASE_01_CLOSURE_REPORT.md)) |
| 02 | UI/UX Design | Closed, approved (DEC-027; [closure](docs/reports/PHASE_02C_CLOSURE_REPORT.md)) |
| 03 | Architecture & Database | Closed, approved with the Bootstrap amendment (DEC-040 to DEC-053; [closure](docs/reports/PHASE_03_CLOSURE_REPORT.md)) |
| 04 | Implementation | In progress ([roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md)) |
| 04 / Stage 01 | Project foundation | **Closed** 2026-12-11 ([closure](docs/reports/STAGE_01_CLOSURE_REPORT.md)) |
| 04 / Stage 02 | Authentication | **Closed** 2026-12-11 ([closure](docs/reports/STAGE_02_CLOSURE_REPORT.md)) |
| 04 / Stage 03 | Design system and shells | **Awaiting official approval of closure** ([closure](docs/reports/STAGE_03_CLOSURE_REPORT.md), [corrections](docs/reports/STAGE_03_FINAL_CORRECTIONS_REPORT.md), [report](docs/reports/STAGE_03_IMPLEMENTATION_REPORT.md), [screenshots](docs/reports/STAGE_03_VISUAL_REPORT.md)) |
| 04 / Stages 04 to 09 | Features | Not started |
| 05 | Testing & Review | Not started |
| 06 | GitHub & Deployment | Not started |

## What Exists

- A running application with registration, sign-in, sessions, password recovery and Customer/Admin roles, in three languages. No shop features yet.
- A design system: 36 shared components, a storefront shell, an administration shell, and a component gallery in development builds.
- Tests passing at `6858b23`: 142 backend, 163 frontend, 272 browser, 7 production-build checks ([checkpoint](docs/reports/STAGE_03_FINAL_VERIFICATION_CHECKPOINT.md)).
- The `ECommerce_Dev` database with the full schema.
- A local Git repository on `main`. No remote.

## Open Before Public Release

Closed stages do **not** mean ready to publish.

| Item | Record |
|---|---|
| High vulnerability in a development tool, **not fixed**; temporary exception | [SE-001](docs/security/SECURITY_EXCEPTIONS.md) |
| Sign-in p95 not consistently within 800 ms | [PF-001](docs/reports/PERFORMANCE_FINDINGS.md) |
| Blocking time to be measured on the deployment environment (within target on the laptop) | [PF-002](docs/reports/PERFORMANCE_FINDINGS.md) |
| Largest paint about 3.9 s on the existing pages; accepted for Stage 03 only | [PF-003](docs/reports/PERFORMANCE_FINDINGS.md) |
| Native language review, screen reader, coverage, real devices, other browsers | [Deferred verification](docs/testing/QUALITY_GATES.md#deferred-verification) |
