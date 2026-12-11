# Page Design Specifications

All 16 page groups from [PAGE_INVENTORY.md](../../product/PAGE_INVENTORY.md). Open any view from [the preview hub](index.html), or add its query to the page URL.

Every page has default, loading (`state=loading`) and error (`state=error`) views, works in English, Arabic and Hebrew, in light and dark, and formats money in ILS. Those are not repeated below.

## Customer storefront

### PG-S01 Home — `pages/home.html`
- **Purpose:** discover categories and new products.
- **Phone:** search first, then a studio hero, category entry points, newest products, store contact details; tab bar.
- **Desktop:** header navigation, wide hero, four or more products per row.
- **States:** empty store (`state=empty`).
- **Requirements:** FR-CAT-01, FR-CAT-03, FR-SET-01.

### PG-S02 Products — `pages/products.html`
- **Purpose:** search, filter, sort and page through the catalog.
- **Phone:** two-column grid; filters in a dialog with a result count; applied filters as removable tags.
- **Desktop:** filter side panel, three to six columns.
- **States:** search results (`q=`), filtered, no results.
- **Requirements:** FR-CAT-08, FR-CAT-03, FR-CAT-02.

### PG-S03 Product details — `pages/product.html?id=lamp`
- **Purpose:** choose a variant and add it to the cart.
- **Phone:** swipeable gallery; price, colour and size selectors; a buy bar fixed at the bottom.
- **Desktop:** gallery beside a sticky purchase column.
- **States:** single variant, out of stock (`state=soldout`), unavailable product (`state=unavailable`). Quantity is limited to stock.
- **Requirements:** FR-CAT-04, FR-CAT-06, FR-CAT-07, FR-CART-02.

### PG-S04 Shopping cart — `pages/cart.html`
- **Purpose:** review and adjust the cart.
- **Phone:** line cards with a stepper and remove (with undo); total and "Checkout" in a bottom dock.
- **Desktop:** lines beside a sticky summary.
- **States:** empty; price changed, quantity capped to stock, and item no longer available (`state=issues`). Free-delivery progress.
- **Requirements:** FR-CART-01 to FR-CART-05.

### PG-S05 Checkout — `pages/checkout.html`
- **Purpose:** place and pay for an order.
- **Flow:** address → payment and coupon → review → sandbox payment → confirmation.
- **Phone:** three visible steps; collapsible summary above the form.
- **Desktop:** form beside a sticky summary.
- **States:** sandbox payment (`state=payment`), payment failed with retry (`state=failed`), confirmation (`state=success`), total changed (`state=changed`), zero total with no payment step (`state=zero`), guest must sign in (`state=guest`), empty cart (`state=empty`). Invalid, expired, below-minimum and used-up coupons each explain why.
- **Requirements:** FR-CHK-01 to FR-CHK-07, FR-PAY-01, FR-PAY-02.

### PG-S06 My orders — `pages/orders.html`
- **Purpose:** follow past and current orders.
- **Views:** list; detail (`id=TS-1045`) with timeline, items and summary; invoice (`view=invoice`).
- **Actions:** cancel before shipment (confirmation dialog), retry a pending payment, print the invoice.
- **States:** empty, signed out; pending payment, processing, delivered, delivery failed, cancelled.
- **Requirements:** FR-ORD-02, FR-ORD-03, FR-PAY-06, FR-PRC-05.

### PG-S07 My profile — `pages/profile.html`
- **Tabs:** profile, password (`tab=password`), addresses (`tab=addresses`).
- **Actions:** edit details; change password; add, edit, delete and set a default address.
- **States:** validation errors, saved, no addresses, signed out.
- **Requirements:** FR-USR-03.

### PG-S08 Authentication — `pages/auth.html`
- **Views:** sign in, register (`view=register`), forgot password (`view=forgot`), reset password (`view=reset`).
- **States:** validation errors, too many attempts, deactivated account, reset link sent, expired link, password changed, sign in to continue to checkout (`return=checkout`).
- The reset message does not reveal whether an email is registered.
- **Requirements:** FR-USR-01, FR-USR-02, FR-CART-03.

## Administration

Side rail from 1024 px. Below that, a bottom tab bar (Dashboard, Products, Orders, Inventory) with the rest under "More". Lists are tables on desktop and cards on phones.

### PG-A01 Dashboard — `pages/admin-dashboard.html`
- Refund-required alert first; total sales as the headline figure with orders and customers; daily sales for 7 or 30 days with a table view; recent orders; low stock; best sellers.
- **States:** no sales yet.
- **Requirements:** FR-DSH-01 to FR-DSH-07.

### PG-A02 Products — `pages/admin-products.html`
- List with search (name or SKU), status filter and pagination.
- Editor (`editor=lamp`, `editor=new`): names in three languages, category, brand, status, description, images with alt text, variant SKUs and prices. Stock is read-only here.
- Dialogs: brands (`dialog=brands`; a brand in use cannot be deleted), archive confirmation.
- **Validation:** English name and category required; SKU unique ignoring case; price above 0; publishing needs an image.
- **Requirements:** FR-CAT-01, FR-CAT-02, FR-CAT-04 to FR-CAT-09, FR-PRC-01.

### PG-A03 Categories — `pages/admin-categories.html`
- Two-level tree; create and edit; a category with products or subcategories cannot be deleted and says why (`dialog=blocked`).
- **Requirements:** FR-CAT-03.

### PG-A04 Inventory — `pages/admin-inventory.html`
- One row per variant; search; low-stock and out-of-stock filters.
- Adjust dialog with a before → after preview; a reason is required; stock cannot go below zero.
- Movement history per variant.
- **Requirements:** FR-INV-01 to FR-INV-04.

### PG-A05 Orders — `pages/admin-orders.html`
- List with status filters and search.
- Detail (`id=TS-1042`): timeline, items, payment attempts, customer, invoice.
- Only transitions allowed by BR-ORD-02 are offered: Confirmed → Processing → Shipped → Delivered or Delivery failed; cancel before shipment. Final statuses say so.
- A refund owed shows a notice with "Record as refunded".
- **Requirements:** FR-ORD-01, FR-ORD-03, FR-ORD-05, FR-PAY-03, FR-PAY-06.

### PG-A06 Customers — `pages/admin-customers.html`
- List with search; detail (`id=c1`) with contact details and orders; deactivate (with consequences stated) and reactivate. No password is ever shown.
- **Requirements:** FR-USR-04.

### PG-A07 Coupons — `pages/admin-coupons.html`
- List with status: active, scheduled, expired, used up, inactive.
- Create and edit; deactivate with confirmation.
- **Validation:** unique code; percentage 1–100 or amount above 0; end date not before start.
- **Requirements:** FR-PRC-02, FR-PRC-03.

### PG-A08 Settings — `pages/admin-settings.html`
- Sections (`section=`): store, inventory, shipping, tax, notifications, activity log (read only).
- **Validation:** amounts 0 or more; tax 0–100; threshold a whole number. Nothing is saved while a field is invalid.
- No secrets or credentials are editable here.
- **Requirements:** FR-SET-01 to FR-SET-04, FR-LOG-01.

## Provisional mock behaviour

These questions are still open in [DECISIONS.md](../../../DECISIONS.md). The prototype needs *some* behaviour to be clickable, so it follows the recommendation listed there. **None of this is approved**, and the screens are easy to change.

| Question | What the prototype does |
|---|---|
| OQ-02 Reservation | Reduces stock when the order is placed; the cart reserves nothing. The 30-minute cancellation of unpaid orders is mentioned, not timed. |
| OQ-05 Coupon limits | Start and end date, active flag, optional minimum, optional total usage limit; one coupon per order. |
| OQ-06 Payment provider | A built-in sandbox screen with "succeed" and "fail" buttons. No provider is chosen. |
| OQ-07 Notifications | Settings offers email notifications only. |
| OQ-09 Refunds | The order is flagged "Refund required"; the admin records "Refunded" by hand. |
| OQ-12 Admin accounts | The demo opens the admin when `admin@tessel.example` signs in. No role system exists. |
| OQ-16 Delivery failed | No automatic restock; unpaid → Voided; paid → Refund required; the status is final. |

One design decision was left to this phase by the page inventory: **administrators use the same sign-in screen as customers (PG-S08)** and land on the dashboard. This is a proposal for owner review.

## What is simulated

All data is invented. Changes live in the browser's local storage until "Reset demo data" in the preview hub. There is no server, authentication, payment, email, upload or database.
