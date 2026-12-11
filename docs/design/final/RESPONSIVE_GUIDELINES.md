# Responsive Guidelines

Mobile is designed first. Wider screens add columns and persistent navigation; they do not define the layout that phones then squeeze.

## Breakpoints

Written in `em`, so they also respond to the reader's text size.

| Query | About | What changes |
|---|---|---|
| base | 320–639 px | One column, bottom tab bar, bottom sheets, card lists |
| `max-width: 22.49em` | under 360 px | Tighter rows, one-column facts, stacked coupon field |
| `min-width: 40em` | 640 px | Two-column forms, sheets become centred dialogs, add buttons gain labels |
| `min-width: 64em` | 1024 px | Desktop: side rail (admin), header navigation (store), data tables, filter side panel, two-column cart and checkout |
| `min-width: 80em` | 1280 px | Four-column product grid, more table columns |
| `min-width: 137.5em` | 2200 px | Base type 19 px, wider containers, six-column grid, four-column dashboard |
| `min-width: 200em` | 3200 px | Base type 22 px |
| `max-width: 18em`, `17em` | large text on a phone | Rows stack and wrap instead of overflowing |
| landscape, height ≤ 31.25em | phones sideways | Shorter bars, decorative art removed |

## Phone patterns

| Need | Pattern |
|---|---|
| Move between sections | Bottom tab bar; "More" sheet for the remaining admin pages |
| Primary action on a task page | Bottom dock (cart, checkout) or buy bar (product) |
| Primary action on an admin list | A `+` button in the search row, which stays at the top while scrolling. It replaces the earlier floating button that covered list content. |
| Table | Card list: media, title, value on the first line; status and labelled details below; actions at the end |
| Row actions | Bottom sheet from a "more" button |
| Filters | Full dialog with a result count, plus removable tags on the list |
| Create or edit | Full-screen dialog or bottom sheet with actions fixed at the bottom |
| Long reference content | Collapsible order summary in checkout |

## Rules

1. No sideways page scrolling at any width from 320 px. Only chip rows, tab rows and settings sections scroll sideways, inside their own strip.
2. Touch targets are at least 44 × 44 px; primary controls are 48 px.
3. Fixed bars add `env(safe-area-inset-bottom)`; pages add matching bottom padding so the last item is never covered.
4. Inputs use at least 16 px text, so phones do not zoom on focus.
5. Fields set the right keyboard: `email`, `tel`, `inputmode="numeric"` or `decimal`.
6. Images declare their size to avoid layout jumps.
7. Zoom is never disabled.

## Right-to-left

The same rules apply in Arabic and Hebrew. Layout uses logical properties, so bars, docks and drawers mirror. Arabic needs more line height, and its labels are often longer than English; check wrapping at 320 px.

## What was tested

Chromium only, at 320, 390, 430, 768, 1024, 1440, 1920 and 3840 px, in both landscape phone sizes and at 200% text. Real devices, Safari and Firefox have not been tested. Results: [Phase 02C report](../../reports/PHASE_02C_FINAL_DESIGN_REPORT.md).
