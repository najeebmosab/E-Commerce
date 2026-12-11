# ADR-003: Professional relational database on SQL Server

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10
- **Related decisions:** ARCH-003, DEC-030, DEC-011, DEC-013, DEC-016 ([DECISIONS.md](../../../DECISIONS.md))

## Context

Orders, stock, coupons and payments must never disagree, and history must survive catalog changes.

## Decision

**Owner approved**

- Relational model with explicit relationships, referential integrity and constraints
- Transactional consistency, optimistic concurrency where appropriate
- Historical order snapshots; translation tables for catalog content; EF Core migrations

**Proposed implementation**

- 38 tables including Identity ([data dictionary](../../database/DATA_DICTIONARY.md))
- Business invariants repeated as check and unique constraints
- Snapshot columns on orders and order lines
- No separate payments table; refunds recorded per charge
- Guest carts kept in the browser

## Alternatives

| Alternative | Why not |
|---|---|
| Document database | Weak fit for cross-entity transactions and constraints. |
| Translations as JSON columns | Harder to constrain and search. |
| Soft delete everywhere | Every query must remember the filter. |

## Rationale

The database is the last place a bug can be stopped, so it is asked to stop as many as it can.

## Consequences

- Some rules exist twice (domain and constraint), on purpose
- A state-machine change may need a migration

## Risks

- The schema script has only been parsed; the first migration may reveal corrections
