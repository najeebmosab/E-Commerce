# Main Agent Handoff

Last updated: 2026-12-10

## State

Phases 01 and 02 are **closed**. Phase 03 (architecture and database design) is delivered. **Stopped, waiting for the owner's approval.**

Do not begin Phase 04, initialize Git, install dependencies, create or connect to a database, run `schema.sql`, or deploy without the owner's say-so.

## Rules From the Owner

- Work only inside `C:\Dev\e-ecommerc`; verify the directory before changing anything.
- Do not touch BankManager or any unrelated project, or global system settings.
- Do not access, modify or copy the legacy e-commerce repository, including its credentials, configuration, code, or assets.
- Deferred features ([OUT_OF_SCOPE.md](../product/OUT_OF_SCOPE.md)) need owner approval before becoming requirements.
- Optimize for engineering quality and proportionate design, not feature count.
- Final summaries to the owner are in Arabic.
- No additional skills, tools or dependencies without the owner's approval; no personal browser profiles or authenticated sessions; never fabricate screenshots, test results or runtime verification.
- Preserve the approved design prototype and all historical concepts.
- Use small sequential workloads; the machine has 8 GB of memory.

Confirm with the owner what each later phase permits.

## Reading Order

1. [PROJECT_STATUS.md](../../PROJECT_STATUS.md), [NEXT_TASKS.md](../../NEXT_TASKS.md), [DECISIONS.md](../../DECISIONS.md)
2. [Phase 03 report](../reports/PHASE_03_ARCHITECTURE_REPORT.md) and the [architecture index](../architecture/README.md)
3. [Roadmap](../implementation/IMPLEMENTATION_ROADMAP.md)
4. [Business rules](../product/BUSINESS_RULES.md), [acceptance criteria](../product/ACCEPTANCE_CRITERIA.md), [page inventory](../product/PAGE_INVENTORY.md)
5. Design: [design system](../design/final/DESIGN_SYSTEM.md), [page specifications](../design/final/PAGE_DESIGN_SPECIFICATIONS.md)

## Core Consistency Model

Stock is deducted atomically at order placement → unpaid electronic orders expire after 30 minutes and restore it → cancellation before shipment restores it once → delivery failure restores nothing → a late payment never reopens an order and is flagged for refund → a duplicate success never changes a Paid order. Orders keep immutable snapshots. Details: [transaction strategy](../database/TRANSACTION_STRATEGY.md).

## Things That Will Bite

- The global Angular CLI is 19; use `npx @angular/cli@21`.
- Pin `@primeuix/themes` 2.0.3 and `jsdom` 29.1.1 ([why](../architecture/TECHNOLOGY_STACK.md#compatibility-risks)).
- `schema.sql` has only been parsed. Check it against the first migration.
- Several documents are generated; edit the source ([table](../architecture/README.md#generated-files-and-checks)).
- UI/UX Pro Max is in `.claude/skills/ui-ux-pro-max/` (DEC-025); run its `search.py` without Python's `-I` flag.

## Design Prototype Map (`docs/design/final/`, approved, do not modify)

`index.html` preview hub · `components.html` · `pages/` · `assets/` · `screenshots/` · `tools/` (`serve.mjs` on port 4318 and QA scripts run through Playwright MCP). It is a static prototype: treat its JavaScript as a description of behaviour, not as a base to build on.

Historical concepts are in `docs/design/concepts/` (preview on port 4317). Do not modify them.

## Conventions

- IDs: `FR-*`/`NFR-*` requirements, `BR-*` rules, `PG-*` pages, `AC-*` criteria, `DEC-*` decisions, `ARCH-*` architecture decisions, `PTD-*` proposed technical decisions, `DESIGN-*`, `OQ-*` (all resolved), `OOS-*` deferred, `WF-*` workflows, `T-*`, `SEC-*`, `E2E-*` tests. Never reuse an ID.
- Requirements are approved. Rule details not marked with a decision are proposed; do not present them as approved.
- When a proposal is approved: add a `DEC-*` entry, then update the affected documents.
