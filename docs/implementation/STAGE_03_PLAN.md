# Stage 03 Plan — Design System, Application Shell, Shared Components

**Status: plan only. Implementation has not started and needs the owner's approval.**

Design source: [`docs/design/final/`](../design/final/) (Concept B Refined, Premium Modern Commerce). Stack: Bootstrap 5.3, ng-bootstrap 20, Bootstrap Icons, SCSS and CSS custom properties ([ADR-010](../architecture/adr/ADR-010-ui-foundation-bootstrap.md)). The visual identity is not redesigned, PrimeNG is prohibited, and **no new dependency is needed**.

## Objective

The approved design as Angular components, so that Stage 04 onward composes pages instead of styling them.

## Reuse what works

| Existing | In Stage 03 |
|---|---|
| `core/auth` (session, refresh across tabs, interceptor, guards, return URL) | **Untouched** |
| `core/i18n`, `core/theme`, `core/storage`, `core/api` | Kept; add a toast for unexpected errors |
| `styles/_tokens`, `_typography`, `_bootstrap-theme`, `_base`, `_components` | Extended to the full token set; `_components` split as classes become components |
| `shared/ui`: `form-field`, `language-menu`, `logo`, `theme-toggle`, `sign-out-button` | Kept; `form-field` gains more control types |
| `layouts`: storefront, admin, skip link | Grown into the designed shells |
| Sign-in, register, recovery, profile pages | Already built to the design; compared and adjusted, not rebuilt |
| Browser tests, including `reflow.spec.ts` | All must keep passing |

## Work, in order

Each step ends with tests passing and one local commit.

| # | Step | Content |
|---|---|---|
| 1 | Tokens and typography | Compare with `assets/css/tokens.css` and add what is missing: studio backdrops, spacing, radius, motion; the type scale; English, Arabic and Hebrew font pairs and line heights; large-screen steps at 137.5em and 200em; reduced motion |
| 2 | Bootstrap and ng-bootstrap theme | Buttons (primary, secondary, destructive, quiet destructive, icon, link) and form controls driven by tokens; dropdown, modal, offcanvas, toast, pagination. Each ng-bootstrap component is checked in right-to-left when first used |
| 3 | Feedback and states | Notice, empty, error with retry, skeleton (grid, list, detail, form, dashboard), result screen, toast; one wrapper that picks loading, empty, error or content from a resource's status |
| 4 | Forms | `form-field` for text, select and textarea; checkbox, switch, radio cards, quantity stepper, focusable error summary |
| 5 | Display and selection | Studio stage, price (always left-to-right, ILS), status chip, stock indicator, product card, data list (table from 64em, cards below), search box, filter chips, removable tag, tabs, pagination |
| 6 | Overlays | Bottom sheet (centred dialog from 40em), form dialog, confirmation, preferences sheet |
| 7 | Storefront shell | Header, desktop navigation, phone tab bar, footer, page container, focus moved to the page heading on navigation |
| 8 | Admin shell | Side rail from 64em; tab bar with "More" below it; link back to the store |
| 9 | Authentication screens | Compare with `pages/auth.html` and the screenshots; fix differences |
| 10 | Component gallery | A development-only route showing every component in every state; it replaces the checks of the temporary foundation screen and is left out of the production build |

**Not in this stage:** catalog, search results, cart, checkout, orders and admin features; and the components only they use (gallery, variant selectors, checkout steps, timeline, invoice, sales chart).

**One rule to confirm:** a navigation entry appears when its page exists. The shells will not link to Cart, Products or the admin sections yet; the component gallery shows the full navigation as designed.

## Rules that apply to every component

- **Layout:** mobile first with the approved breakpoints; no sideways scrolling from 320 px; touch targets at least 44 px; fixed bars respect safe areas and never cover the focused control.
- **Direction:** logical CSS properties; directional icons mirror; prices, e-mails, SKUs and numbers stay left-to-right. No `type` attribute on a component host.
- **Themes:** colours only from tokens; light and dark both checked.
- **Text:** keys in all three languages; nothing hard-coded.
- **Accessibility:** visible focus, accessible names, status never by colour alone; dialogs hold focus, close with Escape and return focus.
- **Code:** standalone, `OnPush`, signals; component styles within the 4 kB warning budget.

## Required tests

| Kind | Covers |
|---|---|
| Vitest | Each component: inputs, states, keyboard behaviour, accessible name; translation key parity |
| Playwright + axe | Shells, authentication pages and gallery; English and Arabic, light and dark; no serious or critical violation |
| Responsive | 320, 390, 430, 768, 1024, 1440, 1920, 3840 px, phone landscape, 200% text |
| Right-to-left | Every overlay and dropdown opens on the correct side in Arabic and Hebrew |
| Keyboard | Navigation, sheets and dialogs without a pointer |
| Visual | Screenshots set beside `docs/design/final/screenshots/` for the owner |
| Security | Production build under the real Content Security Policy with no violation; no `bypassSecurityTrust` |
| Performance | Lighthouse on the shells and sign-in, compared with [PF-002 and PF-003](../reports/PERFORMANCE_FINDINGS.md); gallery absent from the production bundle |

## Acceptance criteria

1. AC-NFR-08, AC-NFR-10 and AC-NFR-12 pass for both shells and the authentication pages.
2. Every component listed above exists, appears in the gallery with its states, and has tests.
3. Loading, empty, error and success states are shared components, not per-page copies.
4. The shells match the approved design; every intended difference is listed.
5. Authentication behaves as before: existing unit and browser tests pass without weakening any.
6. [Common stage gate](../testing/QUALITY_GATES.md#gate-at-the-end-of-every-implementation-stage): build and lint clean, all tests pass, three languages, documents updated, [SE-001](../security/SECURITY_EXCEPTIONS.md) reviewed, no PrimeNG.
7. Owner's visual comparison with the prototype.

## Risks

| Risk | Handling |
|---|---|
| An ng-bootstrap component misbehaves in right-to-left | Checked at first use, in step 2 and 6 |
| The header has about 2 px to spare at 320 px | `reflow.spec.ts` fails if it wraps |
| Start-up already paints late (PF-003) | Shell components stay light; measure before and after |
| 8 GB development machine | One heavy task at a time, one browser-test worker |
