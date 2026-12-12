# Stage 03 Implementation Report: Design System, Shells and Shared Components

Date: 2026-12-11. Plan: [STAGE_03_PLAN.md](../implementation/STAGE_03_PLAN.md). Design reference: [docs/design/final/](../design/final/) (Concept B Refined), not modified.

**State when written: implemented and verified, awaiting the owner's visual review.** Since then corrected and **closed** on 2026-12-12 ([closure](STAGE_03_CLOSURE_REPORT.md)).

Related: [tests and gates](STAGE_03_TEST_REPORT.md), [visual report](STAGE_03_VISUAL_REPORT.md), [self-review](STAGE_03_REVIEW_REPORT.md).

## Steps

| Step | Content | Commit |
|---|---|---|
| 01 | Design tokens, type scale, breakpoints, large screens | `d369358` |
| 02, 03 | Bootstrap controls from tokens; feedback states and toasts | `ac4860d` |
| 04 | Form components | `878b763` |
| 05 | Display and selection components | `2c43d04`, `9fe765a` |
| 06 | Sheets, dialogs, confirmation, preferences | `38bbfac` |
| 07 | Storefront shell | `b0e23f5` |
| 08 | Administration shell | `17d7419` |
| 09 | Account pages moved onto the shared components | `8b96b66` |
| 10 | Component gallery, home page, production exclusion | `a0d9463` |
| Review | Visual defects; self-review defects | `9bf76ce`, `7aba776` |

## Shared components

All under `frontend/src/app/shared/ui/`. 36 components: 31 new, 1 extended, 4 reused.

| Folder | Components |
|---|---|
| `display/` (11) | data list (table from 64em, cards below), filter chips, filter tag, pagination, price, product card, product stage, search box, status chip, stock indicator, tabs |
| `feedback/` (8) | empty state, error state, loading, notice, resource state, result screen, skeleton, toast outlet |
| `forms/` (6) and `form-field.ts` | checkbox, error summary, field error, quantity stepper, radio cards, toggle switch; form field |
| `navigation/` (3) | header navigation, side rail, tab bar |
| `overlays/` (3) | confirmation dialog, preferences sheet, sheet frame; opened through `DialogService` |
| root (4, reused) | language menu, logo, sign-out button, theme toggle |

Extended: `form-field.ts`, from text and password to also email, telephone, number, date, select and textarea.

Supporting services: `core/notifications/toast.service.ts`, `core/api/unexpected-error.interceptor.ts`, `core/navigation/route-focus.ts`, `core/media-query.ts`.

Also reused unchanged: authentication services, guards and interceptor, language and theme services, translation loader, formatting service. The backend was not changed.

## Application shells

**Storefront** (`layouts/storefront-layout.*`): header with logo, links, language, theme and account; bottom tab bar below 64em; footer; skip link; focus moves to the page heading after navigation.

**Administration** (`layouts/admin-layout.*`): side rail from 64em with "View store"; below that a header and a tab bar with a "More" sheet (account, store, preferences, sign out). Route guards and server authorisation are unchanged; the navigation is not what protects the area.

## Progressive navigation (DEC-060)

Links are listed in one file, `layouts/navigation.ts`, and only for pages that exist:

| Visitor | Links |
|---|---|
| Guest | Home, Sign in |
| Customer | Home, Account |
| Administrator | Home, Admin, Account; inside administration: Overview, View store, Account |

There is no search, cart or category control. A browser test collects every visible shell link for each role, on phone and desktop, and opens each one. The full navigation of the approved design appears only in the gallery, as buttons that go nowhere.

## Component gallery

Development build only, at `/dev/gallery`. Its code is in `frontend/src/app/dev/`, its texts and sample pictures in `frontend/dev-assets/`.

It is excluded from production by two settings in `angular.json`: the development configuration replaces an empty route file with the one that has the gallery route, and only it copies `dev-assets/`. Evidence, from `e2e/production/`: no built file is named after or mentions the gallery or its sample data; `/dev/gallery` on the production build shows "Page not found"; its texts and pictures answer 404.

## Other changes

- The temporary foundation screen is gone. `/` is a small home page that says the shop is still being built and offers sign-in or registration. It is not the designed catalog home, which needs the catalog.
- A server or network failure now shows one toast with our own text and the trace number, never the server's message. Sign-in calls and calls that show their own error are excluded.
- Field error texts moved from `auth.field.*` to `common.field.*`.
- Sheets close when the visitor navigates, including with the back button.

## Dependencies

None added, removed or updated. Lock files are unchanged.

## Preview locally

Needs the setup in the [README](../../README.md). In two terminals:

```powershell
dotnet run --project backend/src/ECommerce.Api --launch-profile https
```

```powershell
npm --prefix frontend start
```

| Address | Shows |
|---|---|
| http://localhost:4200/ | Storefront |
| http://localhost:4200/dev/gallery | Every component; language and theme in the header |
| http://localhost:4200/admin | Administration (needs the administrator account) |

## Not in this stage

Catalog, categories, inventory, cart, checkout, orders, coupons, payments, customer administration, dashboards; product image gallery, variant selector, checkout steps, timeline, invoice and sales charts; any database change.

## Known limitations

| Limitation | Effect |
|---|---|
| The new components are used by few real pages yet | Product card, data list, filters, pagination and tabs are proven in the gallery with sample data, not with a server |
| A toast shown while a dialog is open can cover part of the dialog for a few seconds, and ng-bootstrap hides it from screen readers while the dialog is modal | Messages that matter inside a dialog should be shown inside it |
| Largest paint on sign-in and register is 0.2 to 0.3 s later than before | [Performance findings](PERFORMANCE_FINDINGS.md) |
| Arabic and Hebrew texts are not reviewed by native speakers | Includes every text added in this stage |
| Tested in Chromium only; no real devices or screen reader | Deferred verification, unchanged |
