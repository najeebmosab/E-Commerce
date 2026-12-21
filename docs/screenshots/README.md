# Screenshots

169 real screenshots of the **running application** (WebP, about 8.2 MB in total), grouped by area:

| Folder | Content |
|---|---|
| `storefront/` | Home, catalog (search, sort, category, filters), product, cart, checkout, the simulated payment page (choice, declined, succeeded) and the order confirmation after placing an order (cash on delivery and paid) |
| `auth/` | Sign in, register, forgot password, page not found |
| `account/` | My orders, order pages in each state, invoice, profile |
| `admin/` | Dashboard, products, product forms, categories, brands, inventory, orders and filters, order pages, coupons, customers, settings, activity log |

File names are `<page>-<language>-<theme>-<width>.webp`, for example `dashboard-ar-dark-1440.webp`. Languages: `en`, `ar`, `he` (the last two right-to-left). Themes: `light`, `dark`. Widths: 320, 390, 768, 1024, 1440, 1920 pixels (26 pictures at 320, 27 at 390, 11 at 768, 23 at 1024, 80 at 1440, 2 at 1920; the 320 px phone and the 1024 px tablet cover storefront, sign-in, account, checkout, payment and administration). The complete, generated list is [INVENTORY.md](INVENTORY.md); pictures arranged by page are in the [Visual showcase](../visual-showcase/README.md).

## The data is synthetic

Every picture shows the local demonstration database after the [business simulation](../business-workflows/BUSINESS_SIMULATION.md): fictional customers (addresses on `example.com`), fictional orders, sandbox payments. Nothing is a real customer, order or revenue. Product photographs are the demo catalogue's own rendered images.

**Two pre-existing developer test orders** (placed by the local developer account) are in the same database. Wherever that account's real name and address could appear on screen, the capture tool replaces them with a neutral "Demo Customer" before the picture is taken. No password, token, session or reset link appears in any picture.

## How they are produced

`tools/business-simulation/capture-showcase.mjs` drives Chromium (Playwright) against the running app, one navigation per picture, waiting for fonts, images and loading skeletons; chooses representative products and orders by read-only queries; signs in as demo customers from a git-ignored local credentials file; uses an already signed-in administrator browser session for administration pages (no administrator password is handled); and re-encodes pictures to WebP (quality 0.86). Customer and checkout pages use a temporary cart that is removed afterwards. It changes no other data in the database.

**Payment page and order confirmation.** These two screens exist only while an order is being placed, so they could not be photographed from the finished database without adding orders to it. `capture-order-flow.mjs` therefore runs against an **isolated, throw-away restored copy** of the final database (its own API and dev server on other ports) and places a few orders there as synthetic customers; it refuses to run against `ECommerce_Dev`, or on port 4200. Those order numbers (`ORD-1503` and above) exist only in that copy and were removed with it; `ECommerce_Dev` still holds exactly the 502 orders of the simulation. The tables in [`docs/visual-showcase`](../visual-showcase/README.md) are generated from the files by `build-showcase-docs.mjs`.

The earlier README pictures (single-colour placeholder products, a throw-away administrator, produced by an end-to-end test) were **replaced** by this set; they remain in the Git history.

## Known limits of the pictures

- They show the application as it is. They are Chromium captures only: the set was not produced in Firefox or Safari, and the measured mobile-performance limits and other items in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md) still stand.
- Width coverage is deliberately uneven: 1920 px has only the home page and the dashboard, 768 px a selection. The 320 px and 1024 px sets are wider because they are the narrowest phone and the common tablet.
- Administration pictures show the signed-in account `admin@tessel.local` (the developer's own local administrator; `.local` is not a routable domain, so it is not a real mailbox). No other account name appears.
- Pictures at 320 px are full-page captures with the fixed bottom bar hidden, so the bar does not float over the content; administration pages at that width show the clipping described in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md).
- Dates in the pictures come from a simulated year; the catalogue's own creation and opening-stock dates are December 2026 and were preserved (see [the simulation limits](../business-workflows/BUSINESS_SIMULATION.md#honest-limits-of-the-simulation)).
- The payment and confirmation pictures come from the throw-away copy described above, not from `ECommerce_Dev`; the order numbers and the date are those of the copy, and the product photographs are served from the development picture folder.
