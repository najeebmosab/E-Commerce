# ADR-005: Localization

- **Status:** Accepted. The parts under *Owner approved* are approved; the parts under *Proposed implementation* are technical choices open to owner review.
- **Date:** 2026-12-10
- **Related decisions:** DEC-006, DEC-013, DEC-017, ARCH-001, ARCH-003 ([DECISIONS.md](../../../DECISIONS.md))

## Context

Three languages, two directions, interface text from developers and catalog text from the administrator.

## Decision

**Owner approved**

- English default (LTR), Arabic and Hebrew (RTL), ILS
- ngx-translate for interface text; translation tables for catalog content
- English required for catalog content, with fallback; the language choice persists

**Proposed implementation**

- Per-feature JSON files loaded with their routes; a test keeps key sets equal
- API resolves catalog text from `Accept-Language`
- API returns error codes; the client translates
- Native `Intl` formatting with Western digits
- Order lines snapshot names in all three languages

## Alternatives

| Alternative | Why not |
|---|---|
| Angular built-in i18n | One build per language; switching reloads the application. |
| A translation management module | Out of proportion and not approved. |

## Rationale

Switching language is instant and the two kinds of text have the owners they need.

## Consequences

- Every new string needs three entries

## Risks

- Arabic and Hebrew have not been reviewed by native speakers
