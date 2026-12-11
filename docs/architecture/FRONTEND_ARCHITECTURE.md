# Frontend Architecture

One Angular 21 application with storefront and administration. TypeScript strict mode. Status: foundation implemented in Stage 01; the rest is design. UI foundation: [ADR-010](adr/ADR-010-ui-foundation-bootstrap.md).

Visual source of truth: [design system](../design/final/DESIGN_SYSTEM.md), [components](../design/final/COMPONENT_CATALOG.md), [pages](../design/final/PAGE_DESIGN_SPECIFICATIONS.md), [responsive rules](../design/final/RESPONSIVE_GUIDELINES.md).

## Principles

Standalone components; zoneless change detection (the Angular 21 default) with `OnPush`; signals for state; RxJS for asynchronous streams; typed reactive forms (signal forms are still experimental in 21); no server-side rendering.

## Routes

| Path | Page | Guard |
|---|---|---|
| `/` | PG-S01 Home | - |
| `/products`, `/products/:slug` | PG-S02, PG-S03 | - |
| `/cart` | PG-S04 | - |
| `/checkout` | PG-S05 | Customer |
| `/orders`, `/orders/:orderNumber`, `/orders/:orderNumber/invoice` | PG-S06 | Customer |
| `/profile` | PG-S07 | Signed in |
| `/sign-in`, `/register`, `/forgot-password`, `/reset-password` | PG-S08 | - |
| `/admin` … `/admin/settings` | PG-A01 – PG-A08 | Admin (`canMatch`, so the code is not even loaded otherwise) |
| `**` | Not found | - |

Storefront, auth and admin are separate lazy chunks. **One sign-in page** for both roles (approved): after sign-in the role returned by the server decides the landing page, and a `returnUrl` is honoured only if it is a local path the role may open.

Guards are for navigation only. Every permission is enforced by the API.

## Core services

| Service | Responsibility |
|---|---|
| `SessionStore` | Current user and access token, in memory only, as signals. Restores the session at startup. |
| `authInterceptor` | Adds the bearer token and `X-CSRF`; on `401`, refreshes **once** and retries. |
| `RefreshCoordinator` | One refresh at a time, also across tabs (Web Locks API), with a `BroadcastChannel` to announce sign-out. |
| `errorInterceptor` | Turns Problem Details into a typed `ApiError`; unexpected errors raise a toast with the trace id. |
| `languageInterceptor` | Sends `Accept-Language`. |
| `LanguageService` | Language, direction, persistence, translation loading. |
| `ThemeService` | Light, dark, or system; persisted. |
| `CartStore` | One interface over two sources: the browser (guest) and the API (customer); runs the merge after sign-in. A guest cart is dropped after 30 days without activity (BR-CART-01), and keeps the price last seen so a change can be pointed out. That price is display-only; the server never trusts it, and no token or personal data is stored in the browser (DEC-043). |

Startup: restore language and theme from `localStorage` → `POST /auth/refresh` → render. A failed refresh simply means "guest".

## API access

Each feature has a small `…Api` service returning typed observables, and request/response interfaces that mirror the [contract](../api/openapi.yaml). Components never call `HttpClient` directly. All URLs are relative (`/api/v1`).

## State

| State | Where |
|---|---|
| Component UI | `signal`, `computed` |
| Server data for a page | `rxResource` or a feature store (a class with signals) provided at the route |
| Shared across the app | `SessionStore`, `CartStore`, `LanguageService`, `ThemeService` |
| Filters, search, page | The URL query string, so links and Back work |

**No NgRx.** Four small shared stores, no cross-feature event flows, no optimistic multi-entity updates.

RxJS where timing matters: debounced search with `switchMap`; the refresh queue; polling an order while a payment notification is pending (every 2 s, at most 60 s, then a "still processing" message).

## Forms and errors

Typed reactive forms. A shared `FormField` component shows label, hint and translated error, and a focusable error summary, as designed. Server field errors are mapped onto the matching controls. Submit buttons are disabled while sending. Checkout creates one idempotency key per attempt and reuses it when retrying the same submission.

Every data view has the four designed states: loading skeleton, empty, error with retry, content. A shared wrapper component renders them from a resource's status.

## Design system in Angular

- `tokens.css` and the base rules are carried over as global styles. They are the single source of colour, type, spacing and radius.
- **Own components** (from the catalog): buttons, product card, studio stage, price, status chip, stepper, data list (table on desktop, cards on phones), empty, error, skeleton, notice, tab bar, side rail, timeline, invoice.
- **Bootstrap 5.3** for the grid, utilities and foundational form styles, compiled with the approved breakpoints into separate LTR and RTL stylesheets. Its `--bs-*` variables point to our tokens, so light, dark and brand colours stay defined once. No Bootstrap JavaScript.
- **ng-bootstrap** where accessible behaviour is expensive to build: modal and offcanvas (sheets), dropdown, tooltip, popover, accordion, pagination, date picker, toast.
- Icons: Bootstrap Icons, served locally, with mirroring for directional icons.
- The sales chart follows the design: 7 or 30 days, with a table alternative, as a small SVG component of our own (Stage 08). Adding a chart library needs approval.

## Translating the prototype

The prototype describes behaviour; none of its code is copied.

| Prototype shortcut | Angular implementation |
|---|---|
| HTML built from template strings | Components and templates; Angular escapes output |
| Data in `localStorage` | API; only guest cart, language and theme are stored locally |
| `?state=` switches | Real loading, error and empty states; the states become component test cases |
| Strings in one `i18n.js` | Per-feature JSON files |
| Mock totals computed in the browser | Totals come from `/checkout/quote` and `/cart` |
| One page per HTML file | Router |
| "Succeed / fail" buttons that change data | Calls to the simulator, then polling the order. The same screen gains buttons for the other approved scenarios: delayed, duplicate notification, duplicate charge, timeout |

## Responsive and accessibility

The breakpoints and phone patterns in the responsive guidelines are used as written, with logical CSS properties for right-to-left. Route changes move focus to the page heading and set the document title. Targets and checks: [QUALITY_GATES.md](../testing/QUALITY_GATES.md).
