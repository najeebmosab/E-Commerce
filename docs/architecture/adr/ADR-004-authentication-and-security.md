# ADR-004: Authentication and security

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10
- **Related decisions:** ARCH-004, DEC-031, DEC-004, DEC-021 ([DECISIONS.md](../../../DECISIONS.md))

## Context

A browser application with two roles, where deactivation must take effect on existing sessions.

## Decision

**Owner approved**

- ASP.NET Core Identity; JWT access tokens in memory; rotating refresh tokens in HttpOnly Secure cookies
- Server-side authorization and ownership; session revocation; secure password recovery; rate limiting; safe uploads; audit log; OWASP alignment
- Only Admin and Customer; one shared sign-in page

**Proposed implementation**

- Every request checks its session in the database, making revocation immediate
- 10-minute access token; refresh lifetime shorter for admins
- Reuse detection with a 10-second window for parallel refresh
- Same origin, no CORS, `SameSite=Strict` plus CSRF header
- Identity's signed reset tokens, not stored in the database

## Alternatives

| Alternative | Why not |
|---|---|
| Cookie sessions only | Simpler, but the approved design is JWT with refresh. |
| Stateless JWT without a session check | A deactivated user would keep access until expiry, against DEC-021. |
| Tokens in localStorage | Readable by any injected script. |

## Rationale

Meets the approved design and closes its usual gap, revocation, at the price of one indexed query.

## Consequences

- The API is not purely stateless
- Changing the signing key signs everyone out

## Risks

- XSS could still act within an open session; no multi-factor authentication
