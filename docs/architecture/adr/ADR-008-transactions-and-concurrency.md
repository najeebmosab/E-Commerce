# ADR-008: Transaction and concurrency strategy

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10
- **Related decisions:** ARCH-003, DEC-030, DEC-032, DEC-033 ([DECISIONS.md](../../../DECISIONS.md))

## Context

Customers, administrators, the gateway and a background job can act on the same order at the same moment.

## Decision

**Owner approved**

- Transactional consistency with optimistic concurrency where appropriate
- Atomic coupon redemption and release; no overselling; no duplicate processing

**Proposed implementation**

- One transaction per use case; read committed with snapshot
- Update lock on the order for every change; fixed lock order
- Conditional updates for stock and coupons
- `rowversion` for administrator screens
- Idempotency keys as unique columns
- Retry whole transaction on deadlock

## Alternatives

| Alternative | Why not |
|---|---|
| `rowversion` only | Payment and expiry would fail and need retry logic everywhere. |
| A generic idempotency table | Four operations each have a natural unique key. |
| Distributed locks | One database already serializes. |

## Rationale

Locks where actions must queue, optimistic checks where a person should be told their screen is stale.

## Consequences

- Some SQL is specific to SQL Server and tested against it

## Risks

- A new write path that skips the order lock would reintroduce races; reviews must check it
