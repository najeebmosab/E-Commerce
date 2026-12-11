# ADR-001: Technology stack

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10. **Amended 2026-12-11:** PrimeNG is superseded by Bootstrap ([ADR-010](ADR-010-ui-foundation-bootstrap.md), DEC-040). The PrimeNG lines below are kept, struck through, for traceability.
- **Related decisions:** ARCH-001, DEC-028 ([DECISIONS.md](../../../DECISIONS.md))

## Context

A portfolio application by one developer that should show widely used, professional tools. Stack selection had been postponed (DEC-007).

## Decision

**Owner approved**

- Angular 21, TypeScript, Bootstrap with ng-bootstrap and the custom design system, ngx-translate
- ~~PrimeNG with the custom design system~~ (superseded)
- ASP.NET Core 10 Web API, C#, Entity Framework Core 10, SQL Server
- OpenAPI, xUnit, Vitest, Playwright, Git and GitHub

**Proposed implementation**

- Exact versions in [TECHNOLOGY_STACK.md](../TECHNOLOGY_STACK.md); central package management and lock files
- ~~PrimeNG pinned to the MIT-licensed 21.x line with `@primeuix/themes` 2.0.3~~ (superseded)
- No mediator, mapper, validation or logging libraries beyond the framework

## Alternatives

| Alternative | Why not |
|---|---|
| Angular 22 | Not the approved major. It also requires a newer Node than is installed. |
| ~~PrimeNG 22+~~ | Superseded: no PrimeNG at all (DEC-040). |
| No component library | Rebuilding accessible dialogs and date pickers is not where the portfolio value is; ng-bootstrap provides them. |

## Rationale

Mature, typed on both sides, long-term support on the backend, and every part is free to use for this project.

## Consequences

- Backend support runs to November 2028
- Frontend dependencies must be pinned exactly

## Risks

- Angular 21 long-term support ends June 2027
- ~~PrimeNG 21 is unlikely to receive new work~~ (superseded)
