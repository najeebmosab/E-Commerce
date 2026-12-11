# ADR-002: Pragmatic Clean Architecture

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10
- **Related decisions:** ARCH-002, DEC-029, DEC-002 ([DECISIONS.md](../../../DECISIONS.md))

## Context

One store, one team of one, and business rules (stock, money, payment states) that deserve isolation and tests.

## Decision

**Owner approved**

- One Angular application for storefront and admin; one ASP.NET Core backend; one database; one repository
- Separate API, Application, Domain and Infrastructure; feature folders; no unnecessary abstractions

**Proposed implementation**

- Domain has no dependencies; Application depends on Domain and EF Core abstractions
- One handler class per use case, called directly
- No generic repository or unit of work; EF Core is used as is
- Interfaces only for SQL locking, files, e-mail, gateway, current user
- SPA and API served from one origin

## Alternatives

| Alternative | Why not |
|---|---|
| Single project | Rules would mix with HTTP and EF and be hard to test. |
| Strict Clean Architecture with repositories and a mediator | Layers of pass-through code for a small domain. |
| Microservices | No scaling or team reason; turns transactions into a distributed problem. |

## Rationale

Keeps the valuable boundary (rules are testable and independent) without ceremony.

## Consequences

- Application knows EF Core's query API, so swapping the ORM would be work (not a goal)
- A test enforces dependency direction

## Risks

- Handlers can grow large; shared rules must move into Domain rather than be copied
