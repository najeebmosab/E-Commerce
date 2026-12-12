# Stage 04 code review report

2026-12-12. A self-review by the implementing agent. Read: the upload pipeline, the catalog controllers, storefront, product and variant services, the product page and the administration editor and dialogs. The rest is covered by its tests, not by a line-by-line reading. An independent review is Phase 05.

## Shape

- Contracts in Application, rules in Domain, data access in Infrastructure; controllers only translate results. The architecture test holds the layer references.
- Writes run in a transaction with a row lock on the product; writes that pick a unique address or check a shared name also take one catalog lock.
- Frontend features reuse the shared components of Stage 03. New shared behaviour is small: eager pictures and an optional stock mark on the card, an eager stage, `markOptional` on the form field.
- One filter form serves the phone sheet and the desktop panel; the address is the only state of the list.

## Found and fixed

Nine defects, two of them High (a controller helper hiding `ControllerBase.Ok`; concurrent writes deadlocking): [register](STAGE_04_DEFECTS.md). One cosmetic item stays open (S4-07).

## Accepted limits

- `seed-demo` is not one transaction: a failure half-way leaves a partial catalog that it will not complete. It checks the picture files before writing.
- The catalog lock serialises product and category writes. Fine for one administrator; not for bulk import.
- No warning before leaving an editor with unsaved changes.
