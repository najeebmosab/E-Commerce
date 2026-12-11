# Design Improvements: Concept B Refined

Date: 2026-12-10. Phase 02B. **Status: waiting for the owner's visual approval.**

Scope: Storefront Home, Product Details, Admin Dashboard, Product Management. Same mock data as Concept B. No features added.

## Direction: "The Studio"

Concept B put every thing in an identical white box. The refined version treats each product as an object photographed in a studio.

- **The stage is the signature.** Each product stands on a coloured backdrop with a floor line, framed by a shape with two large and two small corners (the "tessel" shape). The same shape appears on the hero, product cards, gallery, category tiles, the KPI panel and the logo.
- **Everything else is quiet.** Lists and details sit on the page background, separated by space and hairlines instead of boxes.
- **One brand colour**, cobalt: `#2436c4` light, `#4658e6` dark. Ink `#131839`. Backdrops: sun, sky, sage, rose, stone, blue.
- **The phone layout was designed first.** Desktop is a separate composition, not a stretched phone and not a shrunk desktop.

## Typography

| Script | Headings and prices | Body |
|---|---|---|
| Latin | Bricolage Grotesque | Instrument Sans |
| Arabic | Alexandria | IBM Plex Sans Arabic |
| Hebrew | Rubik | IBM Plex Sans Hebrew |

All six are under the SIL Open Font License and are hosted locally in [fonts/](fonts/) (12 WOFF2 subsets, about 400 KB, licence texts in `fonts/licenses/`). The browser made **no external requests** during testing.

## Audit Findings and Fixes

Every finding in [VISUAL_AUDIT.md](VISUAL_AUDIT.md) was treated as mandatory.

### Mobile

| # | Finding | What changed | Result |
|---|---|---|---|
| M1 | No mobile navigation | Compact header (logo, language/theme, search) and a bottom bar: Shop, Categories, Cart, Account. Categories open in a bottom sheet. Search stays on screen while scrolling | Fixed |
| M2 | Admin navigation is a scrolling strip | Bottom bar with Dashboard, Products, Orders, Inventory, More. The other sections are in a sheet | Fixed |
| M3 | No price on the first screen | The hero is a still life with two price tags | Fixed |
| M4 | Product name and choices below the fold, price shown twice | Name, price, color and size fit above the purchase bar at 390×844. The bar shows a price only after the main price scrolls away | Fixed |
| M5 | Product list drops category and stock labels | Each row shows image, name, category, brand, SKU, price, status, and a stock bar with words | Fixed |
| M6 | Two headers push the first row down | One header, search, filter chips. The first row starts in the top third | Fixed |
| M7 | Gallery is thumbnails only | Swipe gallery with snap, dots and an "n of 3" counter; works in RTL | Fixed |
| M8 | Editor is a squeezed desktop dialog | Full-screen editor, fixed save bar, each variant as a labelled card | Fixed |
| M9 | No safe-area spacing | Bottom bars and sheets use `env(safe-area-inset-*)` | Implemented; not verified on a device |
| M10 | Primary actions out of thumb reach | Floating "Add product" above the bottom bar; row actions in a bottom sheet; purchase bar at the bottom | Fixed |

### Composition and Hierarchy

| # | Finding | What changed | Result |
|---|---|---|---|
| C1 | Everything is the same box | Three distinct levels: staged imagery, one solid panel (KPIs), open lists | Fixed |
| C2 | Familiar template, no identity | Stage and tessel shape; still-life hero; large feature product in the grid; dark navy admin rail | Fixed (identity is the owner's call) |
| C3 | Dashed box reads as a missing product | Removed; one "View all products" button after the grid | Fixed |
| C4 | Blank areas on desktop | Details moved under the gallery; the purchase column stays in view while scrolling | Mostly fixed: Products at 1440 still has empty space below six rows, because the page size is six |
| C5 | Generic striped table for details | Collapsible Description, Specifications, Delivery and payment | Fixed |

### Typography, Products, Components, Dark Mode

| # | Finding | What changed | Result |
|---|---|---|---|
| T1 | One family, flat scale | Display and body families; headings clearly larger than card titles | Fixed |
| T2 | Faint small metadata | Larger metadata with checked contrast. Nothing under 12 px | Fixed |
| T3 | Latin comma in Arabic | Arabic lists use "،" | Fixed |
| P1 | Products float small in identical tiles | Each product has its own backdrop, framing and floor shadow, and fills more of it | Fixed (relative scale is still illustrative) |
| P2 | Low-stock image contradicts the variant | Image follows the variant color | Fixed |
| P3 | Color options hard to tell apart | Large color swatches with names | Fixed |
| I1 | Icons reused for unrelated things | One new icon set, one meaning per icon | Fixed |
| I2 | Unstyled language select | Language and theme sheet with large choices | Fixed |
| I3 | Small adjacent edit/archive icons | Phone: one "more" button opening labelled actions; archive still asks for confirmation. Desktop: larger, spaced icons | Fixed |
| D1 | Dark mode is a navy recolor | Neutral near-black page with its own surface steps and darkened backdrops | Fixed |
| D2 | Hero dominates; buttons turn pale | Muted backdrops; buttons stay saturated cobalt | Fixed. The sun backdrop reads olive-brown in dark and may deserve another look |

## Before and After, Measured at 390 px

| Measure | Concept B | Refined |
|---|---|---|
| Controls under 44 px, Home / Product / Dashboard / Products | 31 / 28 / 25 / 40 | 0 / 0 / 0 / 0 |
| Product page height | 2846 px | 1958 px |
| Dashboard text elements under 14 px | 65 of 134 | 50 of 122 |

The two control counts were taken with slightly different rules: the "after" count excludes the hidden skip link and measures a stretched card or row link by its whole tappable area.

## How the Skills Were Used

| Skill | Used for |
|---|---|
| Frontend Design 1.1.1 | Direction, typography, avoiding template patterns, one signature element |
| UI/UX Pro Max 2.15.0 | UX guidance on touch targets, navigation and motion |
| dataviz | Sales chart: single series, quiet grid, table alternative |
| Playwright MCP | Rendering, screenshots and automated checks |

UI/UX Pro Max's generated design system ("Liquid Glass" style, Playfair Display with Inter, gold accent) was **rejected**: it conflicts with the brief's ban on glassmorphism, and the fonts do not cover Arabic or Hebrew. Project requirements take precedence over both skills.

## Not Changed

Mock data, business rules, order and payment wording, the set of features, and Concepts A, B and C.
