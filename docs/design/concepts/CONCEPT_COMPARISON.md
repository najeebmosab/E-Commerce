# Concept Comparison — Phase 02A

Three visual directions for the owner to choose between. **No concept has been selected, and this document does not recommend one.**

## How to Preview

**Easiest:** double-click `C:\Dev\e-ecommerc\docs\design\concepts\index.html`.

**Or with a local server** (Node.js, no installation):

```powershell
node C:\Dev\e-ecommerc\docs\design\concepts\tools\serve.mjs
```

Then open <http://127.0.0.1:4317/>. Stop it with `Ctrl+C`.

An internet connection is needed for the web fonts (Google Fonts); without it, system fonts are substituted and the concepts will look noticeably different.

The hub switches screen, concept, desktop/mobile, light/dark, and English/Arabic/Hebrew. Direct links:

| Concept | Home | Product | Dashboard | Products |
|---|---|---|---|---|
| A | [open](concept-a/home.html) | [open](concept-a/product.html) | [open](concept-a/dashboard.html) | [open](concept-a/products.html) |
| B | [open](concept-b/home.html) | [open](concept-b/product.html) | [open](concept-b/dashboard.html) | [open](concept-b/products.html) |
| C | [open](concept-c/home.html) | [open](concept-c/product.html) | [open](concept-c/dashboard.html) | [open](concept-c/products.html) |

## What Is Held Constant

All three read the same data (`shared/data.js`), the same wording (`shared/i18n.js`), the same behaviour (`shared/core.js`), and the same product images. The mock store is **Tessel**, a homeware shop. Differences you see are design differences.

## At a Glance

| | A — Editorial Luxury | B — Modern Digital Commerce | C — Bold Contemporary |
|---|---|---|---|
| Idea | A printed catalogue | Find and buy quickly | Colour and type are the brand |
| Latin type | Bodoni Moda + Hanken Grotesk | IBM Plex Sans | Bricolage Grotesque + Rubik |
| Arabic type | Amiri + Noto Sans Arabic | IBM Plex Sans Arabic | Alexandria + Rubik |
| Hebrew type | Frank Ruhl Libre + Assistant | IBM Plex Sans Hebrew | Rubik |
| Palette | Cool stone, ink, oxblood | Cool white, navy, solid indigo | Bottle green, butter, pink, sky |
| Store navigation | Centred masthead, category row | Search bar first, category tabs | Vertical side spine; bottom dock on mobile |
| Home composition | Split spread, typographic category index, captioned plates in uneven sizes | Promo block, category tiles, even product grid with quick add | Poster headline, unequal category wall, colour mosaic |
| Product page | Large gallery, narrow sticky text column | Thumbnail rail, image, boxed buy panel; sticky buy bar on mobile | Half-page colour field that changes with the chosen variant |
| Admin navigation | Horizontal top bar | Left sidebar | Left spine |
| Dashboard | Large serif figures between rules; 30-day line chart | Panels; 7-day bar chart; compact table | Colour-block totals; labelled bar chart; ranked product blocks |
| Product management | Ledger rows with large thumbnails; side sheet editor | Dense table with stock meters; drawer editor | Product strips with block stock meters; centred modal editor |
| Spacing | Generous, editorial | Compact | Tight gaps between large colour areas |
| Corners | Square | 6 px controls, 12 px surfaces | Square fields, pill buttons |
| Motion | Slow image zoom, underline shift | Quick colour and border changes | Springy press, product tilt |

## Concept A — Editorial Luxury

Cool stone rather than warm cream, with one oxblood accent used for active states and alerts. Hierarchy comes from size and a high-contrast serif; structure comes from thin rules, not boxes.

- **Strengths:** product images get the most calm around them; the storefront feels considered and expensive; Arabic and Hebrew have serif faces with matching character.
- **Trade-offs:** lowest information density, so admin lists and the mobile dashboard scroll furthest. Status is shown with small text and dots, quieter than in B or C. Thin serif strokes need care at large numeric sizes (already adjusted once).

## Concept B — Modern Digital Commerce

One type family across all three scripts, a solid indigo accent, and two corner radii. Hierarchy comes from weight, grouping, and status chips.

- **Strengths:** most information per screen, especially in the admin; the most familiar patterns; the simplest of the three to extend to the remaining pages; the most consistent look across the three languages.
- **Trade-offs:** the least distinctive. It looks like a good commerce product more than a particular store, so identity would rest largely on photography and content.

## Concept C — Bold Contemporary

Each product sits on its own colour. Headlines are heavy and condensed. Rounded shapes are reserved for things that can be pressed.

- **Strengths:** the most memorable; recognisable from a thumbnail; variant selection is unmistakable; dashboard totals and low stock read at a glance.
- **Trade-offs:** colour-heavy screens may tire in daily admin use. Form-heavy pages not yet designed (checkout, settings, authentication) will need a quieter treatment of the same system. Arabic headlines use a wider face, so line breaks differ more from English. Colour fields depend on product images with transparent backgrounds.

## Fit With Approved Decisions

All three support ILS, tax-inclusive 18% pricing, the flat delivery fee and free threshold, two variant options, the order and payment statuses including Delivery Failed, and the approved dashboard metrics.

DESIGN-001 to DESIGN-005 are recorded by name only. If any of them implies a specific direction (for example, DESIGN-001 "Modern Commerce"), please say so when choosing.

## What to Decide

1. Which concept: A, B, or C.
2. Anything to borrow from the other two (for example, a storefront from one with admin density from another).
3. Whether the mock store name and homeware subject should stay as demo content.

## Not Covered Yet

The other 12 page groups; loading and error states; cart, checkout, and authentication; real photography.
