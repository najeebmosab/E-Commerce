# Screenshots

115 real screenshots of the **running application** (WebP, about 5.3 MB in total), grouped by area:

| Folder | Content |
|---|---|
| `storefront/` | Home, catalog (search, sort, category, filters), product, cart, checkout |
| `auth/` | Sign in, register, forgot password, page not found |
| `account/` | My orders, order pages in each state, invoice, profile |
| `admin/` | Dashboard, products, product forms, categories, brands, inventory, orders and filters, order pages, coupons, customers, settings, activity log |

File names are `<page>-<language>-<theme>-<width>.webp`, for example `dashboard-ar-dark-1440.webp`. Languages: `en`, `ar`, `he` (the last two right-to-left). Themes: `light`, `dark`. Widths: 320, 390, 768, 1024, 1440, 1920 pixels. The complete, generated list is [INVENTORY.md](INVENTORY.md); pictures arranged by page are in the [Visual showcase](../visual-showcase/README.md).

## The data is synthetic

Every picture shows the local demonstration database after the [business simulation](../business-workflows/BUSINESS_SIMULATION.md): fictional customers (addresses on `example.com`), fictional orders, sandbox payments. Nothing is a real customer, order or revenue. Product photographs are the demo catalogue's own rendered images.

**Two pre-existing developer test orders** (placed by the local developer account) are in the same database. Wherever that account's real name and address could appear on screen, the capture tool replaces them with a neutral "Demo Customer" before the picture is taken. No password, token, session or reset link appears in any picture.

## How they are produced

`tools/business-simulation/capture-showcase.mjs` drives Chromium (Playwright) against the running app, one navigation per picture, waiting for fonts, images and loading skeletons; chooses representative products and orders by read-only queries; signs in as demo customers from a git-ignored local credentials file; uses an already signed-in administrator browser session for administration pages (no administrator password is handled); and re-encodes pictures to WebP (quality 0.86). Customer and checkout pages use a temporary cart that is removed afterwards. It changes no other data. The tables in [`docs/visual-showcase`](../visual-showcase/README.md) are generated from the files by `build-showcase-docs.mjs`.

The earlier README pictures (single-colour placeholder products, a throw-away administrator, produced by an end-to-end test) were **replaced** by this set; they remain in the Git history.

## Known limits of the pictures

They show the application as it is: it has not been tested in Firefox or Safari for this set, and the measured mobile-performance limits and other items in [KNOWN_ISSUES.md](../../KNOWN_ISSUES.md) still stand. Orders are pictured in the states the simulation produced; a payment page of the sandbox simulator and the order confirmation right after placing an order are not pictured, because that would require placing a new order.
