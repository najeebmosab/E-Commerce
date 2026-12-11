# ADR-009: Testing strategy

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10
- **Related decisions:** ARCH-001, DEC-028, OQ-13, DEC-038 ([DECISIONS.md](../../../DECISIONS.md))

## Context

The project is judged on engineering quality, and its hardest rules are about concurrency in SQL Server.

## Decision

**Owner approved**

- xUnit, Vitest, Playwright
- Practical, measurable quality targets

**Proposed implementation**

- Integration tests against real SQL Server in a throwaway database; no in-memory provider
- Concurrency tests assert on stored data
- A matrix test covers every endpoint and role
- Numeric gates in [QUALITY_GATES.md](../../testing/QUALITY_GATES.md)

## Alternatives

| Alternative | Why not |
|---|---|
| EF in-memory provider | Does not enforce constraints, transactions or collation. |
| SQL Server in a container | Docker is not installed. |
| Mostly end-to-end tests | Slow and imprecise about causes. |

## Rationale

Tests run where the guarantees actually live.

## Consequences

- Backend tests need a local SQL Server

## Risks

- The 8 GB development machine limits how much can run at once
