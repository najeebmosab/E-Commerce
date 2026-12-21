# Visual showcase

A tour of the implemented Tessel application, organised by area. Each page shows the same screens across **devices** (320, 390, 768, 1024, 1440 and 1920 px wide), **languages** (English, plus Arabic and Hebrew mirrored right-to-left) and **themes** (light and dark). The set is deliberately selective rather than a full cross-product: every implemented page has a baseline picture and the variations that show something different.

> **These are synthetic demonstration data.** The shop is a portfolio project: it has no real customers, orders or revenue. The twelve months of activity (100 fictional customers on `example.com` addresses, 500 orders, 15 coupons, payments through the sandbox simulator, refunds, restocks) was generated through the application's own API; see [Business simulation](../business-workflows/BUSINESS_SIMULATION.md). Product pictures are the project's own 3D illustrations.

| Area | What it covers | Pictures |
|---|---|---|
| [Storefront](storefront.md) | The public shop: home, catalog with search, sorting and category filters, product pages, cart and checkout. | 61 |
| [Authentication](auth.md) | Sign-in, registration, password recovery and the not-found page. | 12 |
| [Customer account](account.md) | Profile and addresses, order history, order details at every stage, and the demonstration invoice. | 28 |
| [Administration](admin.md) | Dashboard, products, categories, inventory, orders, coupons, customers and store settings. | 68 |

## Coverage at a glance

- **169 pictures**, 8.2 MB in total (WebP, re-encoded by Chromium from the PNG capture).
- Languages: English 111, Arabic 36, Hebrew 22. Themes: light 126, dark 43.
- Widths: 320px × 26, 390px × 27, 768px × 11, 1024px × 23, 1440px × 80, 1920px × 2.
- A complete file list is in [docs/screenshots/INVENTORY.md](../screenshots/INVENTORY.md).

## Related

- [User guide](../user-guide/README.md): how to use each part of the application, with these pictures.
- [Business workflows](../business-workflows/README.md): the commercial processes (buying, fulfilment, inventory, coupons, refunds) and how the parts work together.
- [How the pictures are made](../screenshots/README.md).

## What is not here, because it does not exist

Brand management (the *Brands* panel on the Products page) and the activity log (*Settings → Activity log*) are covered. The application has **no** separate reports or analytics page beyond the dashboard, no users-and-roles page, no returns workflow and no reviews. Nothing is mocked up for them. See [Known limitations](../../README.md#known-limitations-and-honest-scope).
