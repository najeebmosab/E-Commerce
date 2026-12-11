# ADR-007: Payment simulation and idempotency

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10
- **Related decisions:** OQ-06, OQ-09, DEC-005, DEC-018, DEC-019, DEC-034, DEC-036, DEC-056 ([DECISIONS.md](../../../DECISIONS.md))

## Context

A sandbox payment that behaves like a real gateway, including its awkward cases, without external accounts or money.

## Decision

**Owner approved**

- Internal simulated gateway; no real payments or card data; success, failure, delayed, duplicate and timeout scenarios
- Authenticated, idempotent notifications; attempts separate from the order's payment status
- Refund Required and a manual, audited refund record; late and duplicate successes never corrupt a valid state
- A success processed after the 30-minute deadline is late and needs a refund; it never reopens the order (DEC-042)
- Unrestricted simulation controls are never exposed in production (DEC-051)
- A refund is reported on the day it is recorded (Asia/Jerusalem); past revenue is not rewritten (DEC-056)

**Proposed implementation**

- HMAC-signed HTTP notifications to a real webhook
- `eventId` and provider transaction id unique in the database
- An extra charge becomes its own flagged attempt
- Development-only simulation controls; the simulator refuses to start in Production (DEC-051)

## Alternatives

| Alternative | Why not |
|---|---|
| A provider's test mode | Needs an account and network; failure cases are hard to reproduce. |
| Browser reports the result | Trivially forged. |

## Rationale

The verification path is the same one a real integration would use, and every edge case can be triggered on demand.

## Consequences

- Replacing the simulator means a new `IPaymentGateway` and signature scheme; the state rules stay

## Risks

- A future public demo that wants the simulator needs a separate owner decision
