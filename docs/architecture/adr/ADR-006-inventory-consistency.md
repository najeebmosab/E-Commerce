# ADR-006: Inventory consistency

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10
- **Related decisions:** OQ-02, OQ-16, DEC-032, DEC-039 ([DECISIONS.md](../../../DECISIONS.md))

## Context

The last item must not be sold twice, and stock must come back exactly once when an unpaid order dies.

## Decision

**Owner approved**

- No reservation in the cart; stock deducted atomically at order placement
- Unpaid electronic orders expire after 30 minutes; stock restored exactly once on expiry or cancellation
- Delivery failure restores nothing; an administrator adjusts

**Proposed implementation**

- Conditional update `WHERE Quantity >= @n`, rows locked in variant order
- Unique stock movement per order line and type as a hard guarantee
- Expiry job every 60 seconds, one transaction per order
- Inventory in its own table

## Alternatives

| Alternative | Why not |
|---|---|
| Reserve on add-to-cart | Not approved; needs expiry and lets browsers hoard stock. |
| Application lock | Fails with a second instance. |
| Serializable isolation | More deadlocks for no extra safety here. |

## Rationale

One SQL statement decides who gets the last item.

## Consequences

- A customer can lose an item between cart and checkout and is told

## Risks

- Unpaid orders can hold stock for 30 minutes
