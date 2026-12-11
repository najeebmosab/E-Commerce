# ADR-010: UI foundation — Bootstrap, ng-bootstrap, Bootstrap Icons

- **Status:** Accepted (owner approved).
- **Date:** 2026-12-11
- **Related decisions:** DEC-040, DEC-046 ([DECISIONS.md](../../../DECISIONS.md))
- **Supersedes:** the PrimeNG parts of [ADR-001](ADR-001-technology-stack.md), DEC-028 and PTD-05.

## Context

Phase 03 selected PrimeNG 21. The owner rejected it before any code was written.

## Decision

**Owner approved**

- Bootstrap 5.3.x for the grid, utilities and foundational form and component styles.
- ng-bootstrap for interactive components (modal, dropdown, tooltip, popover, offcanvas, accordion, pagination, datepicker when needed).
- Bootstrap Icons, served locally.
- Custom SCSS, CSS custom properties and our own Angular components carry the approved design.
- No Bootstrap JavaScript bundle, no jQuery. No Angular Material, Tailwind, Angular CDK, NgRx or other UI framework without a demonstrated need and owner approval.
- PrimeNG and its companion packages are prohibited.

**Implementation**

- Bootstrap is compiled from its Sass source with the approved breakpoints (see below), then mirrored with RTLCSS, the tool Bootstrap itself uses. The build produces `bootstrap-ltr.css` and `bootstrap-rtl.css`; exactly one is applied at a time and a language change swaps it without reloading.
- Grid breakpoints: `sm` 360 px, `md` 640 px, `lg` 1024 px, `xl` 1280 px, `xxl` 2200 px, matching the [responsive guidelines](../../design/final/RESPONSIVE_GUIDELINES.md).
- Design tokens drive Bootstrap's `--bs-*` variables; light and dark use `data-theme` and `data-bs-theme` together.
- Bootstrap Icons replace the prototype's hand-drawn SVG icon set. They look slightly different from the prototype screenshots.

## Alternatives

| Alternative | Why not |
|---|---|
| Keep PrimeNG | Rejected by the owner |
| Bootstrap's prebuilt CSS files | Their breakpoints do not match the approved ones |
| Both LTR and RTL files loaded together | The rules conflict |

## Consequences

- Components PrimeNG would have supplied (toast, file upload, chart) are built on ng-bootstrap or as our own components in their stages. ng-bootstrap has a toast; file upload uses a native input; the chart is a small SVG component unless a library is approved.
- ng-bootstrap releases follow Angular majors: 20.x is the line for Angular 21.

## Risks

- ng-bootstrap 20 requires `@angular/localize` and `@popperjs/core`.
- Right-to-left behaviour of each ng-bootstrap component must be checked when it is first used.
