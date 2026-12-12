# Stage 04 visual review

2026-12-12. Screenshots with the demo catalog, taken by `e2e/tests/screenshots-stage-04.spec.ts` in [stage-04/screenshots](stage-04/screenshots/): English light and Arabic dark on phone (390 px) and desktop (1440 px), Hebrew light on the phone. The agent looked at a selection of them, not at every file; **the owner's review is the gate**.

| Screen | Files |
|---|---|
| Home | `home-*` |
| Product list, filtered, filters sheet | `products-*`, `products-filtered-*`, `filters-phone-*` |
| Product | `product-*` |
| Administration: products, editor, categories | `admin-products-*`, `admin-editor-*`, `admin-categories-*` |

Automated besides: no horizontal overflow and no axe violation on the catalog screens, including Arabic and Hebrew at 320 px in the dark theme. The brands, options, variant and picture dialogs are exercised by tests but have no screenshot.

Fixed from the pictures: the missing space in "From ₪389.00" and the "(optional)" labels in the filters. Open: the edit button of long rows wraps on phones (S4-07). On the desktop home page "View all products" spans the whole width; kept.
