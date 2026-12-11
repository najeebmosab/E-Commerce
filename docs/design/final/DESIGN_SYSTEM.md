# Design System — Tessel (Premium Modern Commerce)

The approved visual direction (DEC-026): **Concept B Refined**. "Tessel" is a placeholder brand name.

This is a design reference, not a technology choice. The CSS custom properties below carry over to whatever stack Phase 03 selects.

| Layer | File |
|---|---|
| Tokens | [assets/css/tokens.css](assets/css/tokens.css) |
| Reset, global type, chart | [assets/css/base.css](assets/css/base.css) |
| Shared components | [assets/css/components.css](assets/css/components.css), [assets/css/final.css](assets/css/final.css) |
| Storefront layouts | [assets/css/store.css](assets/css/store.css) |
| Administration layouts | [assets/css/admin.css](assets/css/admin.css) |

Live reference: [components.html](components.html). Component rules: [COMPONENT_CATALOG.md](COMPONENT_CATALOG.md). Layout rules: [RESPONSIVE_GUIDELINES.md](RESPONSIVE_GUIDELINES.md).

## 1. Principles

1. **The product is lit like an object in a studio.** Every product image sits on a coloured backdrop with a floor line. This is the one bold element; everything around it stays quiet.
2. **One asymmetric shape.** The "tessel" corner: large radius at start-top and end-bottom, small radius on the other two. It mirrors automatically in RTL.
3. **One accent.** Cobalt marks the primary action and the current location. Status colours mean status and nothing else.
4. **Thumb first.** On phones the primary action sits at the bottom edge and never covers content.
5. **Plain words.** A button says what it does. An empty or failed screen says what happened and what to do next.

## 2. Colour

Components use tokens only.

### Semantic tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg`, `--page` | `#ffffff` | `#0c0d11` | Page background |
| `--surface` | `#ffffff` | `#16181f` | Bars, sheets, dialogs |
| `--surface-2` | `#f2f3f8` | `#1e212a` | Panels, inputs, hover |
| `--ink` | `#131839` | `#f3f2ee` | Primary text |
| `--ink-2` | `#353b60` | `#d3d3da` | Secondary text |
| `--muted` | `#545a7a` | `#a6a9b8` | Hints, metadata |
| `--line` | `#e2e4ee` | `#2b2e39` | Dividers |
| `--line-strong` | `#858aa6` | `#6d7183` | Control borders |
| `--brand` / `--on-brand` | `#2436c4` / `#ffffff` | `#4658e6` / `#ffffff` | Primary action |
| `--brand-press` | `#1b2999` | `#3646c4` | Hover and pressed |
| `--brand-text` | `#2436c4` | `#aab6ff` | Links, current item |
| `--brand-soft` | `#e8eafc` | `#20264f` | Selected background |
| `--focus` | `#2436c4` | `#aab6ff` | Focus outline |
| `--ok` / `--ok-soft` | `#14653b` / `#def2e6` | `#7ed6a6` / `#12301f` | Paid, delivered, in stock |
| `--warn` / `--warn-soft` | `#7a4c00` / `#fcedc6` | `#f2c46b` / `#352809` | Pending, low stock |
| `--danger` / `--danger-soft` | `#a8221b` / `#fbe3e0` | `#ff9d95` / `#3d1815` | Errors, out of stock, destructive |
| `--neutral-soft` | `#ebecf2` | `#262934` | Neutral status |
| `--chart` / `--grid` | `#3447d1` / `#e7e9f1` | `#8091ff` / `#282b35` | Sales chart |
| `--kpi` | `#1b2685` | `#1a2054` | Headline figure block |
| `--rail` | `#131839` | `#121319` | Admin side navigation |

Status is never shown by colour alone: every chip, notice and stock indicator carries a text label.

### Studio backdrops

Wall and floor pairs used behind product images.

| Name | Light | Dark |
|---|---|---|
| sun | `#f6dc8f` / `#ecca6c` | `#8a5d16` / `#6b460e` |
| sky | `#d6defa` / `#c3cff3` | `#1d2647` / `#151c36` |
| sage | `#dbe6d5` / `#c9d8c1` | `#1f2e23` / `#17231b` |
| rose | `#f3dad6` / `#e8c6c0` | `#382220` / `#2a1917` |
| stone | `#e5e4e8` / `#d5d4da` | `#2a2b33` / `#202127` |
| blue | `#3b4fd8` / `#2b3bb4` | `#222f8c` / `#19226a` |

The dark "sun" pair was retuned in this phase from an olive-brown to a lamp-lit amber.

### Themes

Light is the default. Dark is selected with `data-theme="dark"` on the root element; it is a separately chosen set of values, not an inversion.

## 3. Typography

All fonts are hosted locally under the SIL Open Font License ([assets/fonts/](assets/fonts/)).

| Role | English | Arabic | Hebrew |
|---|---|---|---|
| Display (h1–h3, large figures) | Bricolage Grotesque | Alexandria | Rubik |
| Body and controls | Instrument Sans | IBM Plex Sans Arabic | IBM Plex Sans Hebrew |

- Base size 16 px (1rem). All type is set in rem, so it follows the reader's text-size setting.
- Body line height 1.5 (Arabic 1.7). Heading line height 1.12 (Arabic 1.38, Hebrew 1.2).
- Negative letter spacing applies to Latin headings only. Arabic and Hebrew always use zero.
- Prices and quantities use tabular figures.
- No all-caps labels.

| Step | Size | Use |
|---|---|---|
| Display | 2–2.25rem and up on wide screens | Page and hero titles |
| Title | 1.5rem | Section headings |
| Subtitle | 1.125–1.25rem | Panel and dialog headings |
| Body | 1rem | Default |
| Small | 0.875rem | Metadata, hints |
| Micro | 0.75–0.8125rem | Tab bar labels, chips |

## 4. Spacing and layout

- Spacing steps in rem: 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1, 1.25, 1.5, 2, 2.5.
- Page gutter `--gutter`: 1rem on phones, larger on wide screens.
- Control height `--tap`: 3rem (48 px). Minimum touch target 2.75rem (44 px).
- Bottom navigation height `--tabbar`: 4.25rem, plus `env(safe-area-inset-bottom)`.
- Storefront content is centred with a maximum width; the admin uses a fixed side rail plus fluid content from 64em.

## 5. Corners, borders and elevation

| Token | Value | Use |
|---|---|---|
| `--r-s` | 0.375rem | Chips, the small corners of the tessel shape |
| `--r-m` | 0.75rem | Panels, inputs |
| `--r-l` | 1.75rem | Large tessel corners |
| pill | 999px | Buttons, search, segmented controls |

- Separation comes from space, a 1px `--line` divider, or a `--surface-2` fill.
- Shadows are reserved for things that float: dialogs, sheets, toasts, the selected segment.

## 6. Iconography

- Inline SVG, 24-unit grid, 1.75 stroke, rounded caps, `currentColor`.
- Default size 1.375rem.
- Directional icons (back, arrow, chevron, sign out) carry the `flip` class and mirror in RTL. Others (search, cart, check, clock) do not.
- Icons are decorative beside text; an icon-only button always has an accessible name.

## 7. Motion

| Motion | Duration | Purpose |
|---|---|---|
| Button press | 100 ms | Confirms the tap |
| Colour change | 150 ms | Hover and selection |
| Sheet rising | 220 ms ease-out | Shows where it came from |
| Toast | 200 ms | Appears without stealing focus |

No scroll-triggered or decorative entrance animation. With `prefers-reduced-motion: reduce`, all transitions and animations are removed.

## 8. Left-to-right and right-to-left

- `dir` and `lang` are set on the root element: `en` is LTR, `ar` and `he` are RTL.
- Layout uses logical properties (`inline-start`, `inline-end`), so it mirrors without separate stylesheets.
- Mirrored: navigation order, drawers, the tessel shape, directional icons, the chart's time axis.
- Not mirrored: product images, digits, prices, SKUs, order numbers, email addresses, phone numbers.
- Left-to-right values inside right-to-left text are isolated with `<bdi dir="ltr">`, or with Unicode isolates inside translated sentences.
- Currency is ILS, written `₪1,234.00`.

## 9. Accessibility rules

These are design rules that the prototype was checked against where possible. **This is not a claim of WCAG conformance**; no screen-reader testing or audit has been done.

- Text contrast at least 4.5:1 (3:1 for large text).
- Visible 3 px focus outline on every interactive element.
- A focused control must not be hidden behind a sticky or fixed bar.
- Touch targets at least 44 × 44 px.
- Every field has a visible label; errors appear beside the field and in a focusable summary.
- Dialogs use the native `dialog` element: focus is held inside, Escape closes, focus returns to the opener.
- A "Skip to content" link is the first focusable element.
- The chart has a table view.
- Layout holds at 200% text size and at 320 px width without sideways scrolling.

## 10. Content rules

- Sentence case. Plain verbs. An action keeps one name from button to confirmation ("Save" → "Saved").
- Errors say what is wrong and how to fix it.
- Destructive actions state their consequence before asking for confirmation.
- In this prototype, every simulated operation says it is simulated.
