# Visual Audit: Concept B (Before Refinement)

Date: 2026-12-10. Phase 02B, read-only audit. No Concept B file was changed.

**Method:** rendered in Chrome through Playwright MCP (isolated, headless) and inspected the screenshots in [screenshots/before/](screenshots/before/). Four screens at 1440, 430, 390 and 320 px in English light; 390 px also in dark and Arabic; the product editor at 390 px. Sizes below were measured in the browser. No JavaScript errors occurred during capture.

Severity: **High** hurts use or the premium impression directly; **Medium** is clearly visible; **Low** is polish.

## Measured

| Screen (390 px) | Controls under 44 px in at least one dimension | Page height |
|---|---|---|
| Home | 31 of 46 | 2915 px |
| Product | 28 of 41 | 2846 px |
| Dashboard | 25 of 25 | 2639 px |
| Products | 40 of 40 | 1385 px |

Counts include text links and the skip link. On the dashboard, 65 of 134 text elements are smaller than 14 px. Text sizes on the storefront sit almost entirely between 12 and 20 px, with one large headline.

## Mobile

| # | Severity | Finding | Where |
|---|---|---|---|
| M1 | High | No mobile navigation. The storefront header is the desktop header wrapped into three rows (logo and four controls, search, scrolling categories), about 160 px of an 844 px screen. | Home, Product |
| M2 | High | Admin navigation is a sideways-scrolling strip. Under three of eight sections are visible and the third is clipped. | Dashboard, Products |
| M3 | High | The first product price on Home is below the first screen; a tall hero with a stacked image fills it. | Home |
| M4 | High | On the product screen the name starts near the bottom of the first screen, and the price appears twice at once (page and sticky bar). Color, size and stock are all below the fold. | Product |
| M5 | High | The product list drops information: category is gone and stock is a bare number ("23", "41") with no label or bar. | Products |
| M6 | High | Two stacked headers and wrapped action buttons push the first product row to roughly 40% down the screen (lower still at 320 px). | Products |
| M7 | Medium | The gallery is thumbnails only. No swipe gesture or position indicator. | Product |
| M8 | Medium | The product editor is a desktop dialog squeezed into the viewport, with side margins and 8 controls under 44 px. | Editor |
| M9 | Medium | No safe-area spacing for the sticky purchase bar. | Product |
| M10 | Medium | Primary actions sit at the top of the screen, out of thumb reach, in admin. | Products, Dashboard |

## Composition and hierarchy

| # | Severity | Finding |
|---|---|---|
| C1 | High | Everything is the same white box with a 1 px border and a rounded corner: hero tiles, category tiles, product cards, delivery notes, KPI strip, chart, lists. 20 such boxes on Home. Nothing is more important than anything else. |
| C2 | High | The layout is a familiar template: blue hero plus two side tiles, five category chips, four-column grid. Admin is sidebar, three KPIs, bar chart, two tables. Nothing identifies the brand if the logo is removed. |
| C3 | Medium | Home ends its grid with a dashed "View all products" box that reads as a missing product, and repeats the link above it. |
| C4 | Medium | The product screen has a large blank area beside the gallery under the purchase panel; Products desktop leaves the bottom quarter empty. |
| C5 | Medium | Details and specifications use a generic striped table in another bordered box. |

## Typography

| # | Severity | Finding |
|---|---|---|
| T1 | High | One family at a compressed scale. Section headings (20 px) are barely larger than card titles, so pages read flat. |
| T2 | Medium | Metadata (brand, stock, VAT line, KPI notes) is small gray text that fades, more so in Arabic. |
| T3 | Low | Arabic strings join values with a Latin comma ("طباشيري, صغير") instead of "،". |

## Product presentation

| # | Severity | Finding |
|---|---|---|
| P1 | High | Products float small in pale tiles with identical framing, so a stool, a mug and a lamp have no sense of scale or material. |
| P2 | Medium | Low-stock rows show the Chalk lamp image for Rust and Ink variants. The image contradicts the label. |
| P3 | Medium | The color options are tiny thumbnails; the difference between them is hard to see on a phone. |

## Icons and components

| # | Severity | Finding |
|---|---|---|
| I1 | Medium | Icons are reused for unrelated things: the Orders icon also marks Total sales, the Products icon also marks Total orders, Inventory uses a price tag, "View store" is a bare chevron. |
| I2 | Medium | The language switcher is an unstyled native select that looks detached from its neighbors. |
| I3 | Low | Edit and archive are two small unlabeled outline icons side by side; a mis-tap is easy. |

## Dark mode

| # | Severity | Finding |
|---|---|---|
| D1 | Medium | It reads as a navy recolor: page, cards and image tiles are close in value, so borders do all the separating. |
| D2 | Medium | The hero stays a saturated blue block and dominates; primary buttons turn pale lavender and lose weight. |

## RTL (Arabic, 390 px)

Mirroring, breadcrumbs, the quantity stepper and the category strip behave correctly. Findings: T3 above, and every mobile problem above carries over. Hebrew was not re-audited here; Phase 02A captured it.

## What to keep

Clear status wording with color plus text; a visible refund alert; prices with the VAT line; variant prices shown on the size choices; a chart with a table alternative; logical-property RTL support.
