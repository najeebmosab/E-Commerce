# Business Rules

Status of each rule:

- **A** — Approved: stated by the owner's requirements, or approved later by a decision. A `DEC-*` reference in the "Proposed detail" column means that detail is **now approved**.
- **P** — Proposed: a recommended detail, **not owner-approved**, that can be accepted or changed at phase review. All open questions (`OQ-*`) were resolved on 2026-12-10 (DEC-032 to DEC-039); the policy approved by each decision is worded in [DECISIONS.md](../../DECISIONS.md), which takes precedence over extra detail here.

Where a rule mixes both, the proposed part is in the "Proposed detail" column.

## Catalog

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-CAT-01 | A product is Draft, Published, or Archived. | Only Published products are visible or purchasable in the storefront. Publishing requires an English name, a category, at least one image, and at least one active variant with a price. |
| BR-CAT-02 | Categories have main categories and subcategories. | Exactly two levels. A product belongs to one category (main or sub). Filtering by a main category includes its subcategories. |
| BR-CAT-03 | Variants are simple; price and stock belong to the variant. | Every product has at least one variant. **A (DEC-016):** a variant is described by at most two options (e.g. size, color). A product without options has one default variant. |
| BR-CAT-04 | SKUs are unique. | Unique across all products, case-insensitive, including archived ones. |
| BR-CAT-05 | Products have images. | One primary image plus a small gallery; type and size are validated on upload; each image has alternative text. |
| BR-CAT-06 | — | A brand or category that is in use cannot be deleted. A product has zero or one brand. |
| BR-CAT-07 | Search, filtering, sorting, and pagination exist. | Search by name and SKU (SKU search for Admin only). Storefront filters: category, brand, price range, in stock. Sort: newest, price ascending, price descending, name. Page size is capped by the server. |
| BR-CAT-08 | Historical order information is preserved. | A product or variant that appears in any order cannot be hard-deleted; it is archived or deactivated. |

## Inventory

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-INV-01 | One warehouse holds stock per variant. | The stored quantity is the quantity **available to sell**. It is a non-negative integer. |
| BR-INV-02 | Overselling is prevented. | Adding to cart does **not** reserve stock. Stock is reserved when the order is placed, by deducting it from the available quantity. **A (DEC-032).** |
| BR-INV-03 | Concurrent purchases are handled safely. | Order creation and stock deduction happen in one database transaction, using a conditional update that succeeds only if available quantity ≥ requested quantity. If any line fails, the whole order fails. **A (DEC-032).** |
| BR-INV-04 | — | Reserved stock is returned exactly once when an order is cancelled, including automatic cancellation of an unpaid order after the payment window (default 30 minutes). **A (DEC-032).** |
| BR-INV-05 | Stock movement history is kept. | Every quantity change writes an append-only record: variant, signed change, resulting quantity, reason (initial, adjustment, order, cancellation), order reference or Admin, timestamp. A manual adjustment requires a note and cannot make stock negative. |
| BR-INV-06 | Low stock is indicated. | A variant is low stock when available quantity ≤ the threshold in settings (default 5). One global threshold. |

## Cart

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-CART-01 | Guests and Customers have carts; the authenticated cart persists. | The authenticated cart is stored server-side and follows the account across devices. A guest cart survives a browser restart and may expire after 30 days of inactivity. |
| BR-CART-02 | Quantities can be changed; stock is validated by the backend. | Quantity is an integer ≥ 1 and ≤ available stock. One line per variant. |
| BR-CART-03 | The guest cart merges after authentication. | Union of both carts; quantities for the same variant are added and capped at available stock; the Customer is told about any capped or removed line. A merge runs once. |
| BR-CART-04 | The backend validates price and stock. | The client never supplies prices. The cart shows current prices. Unavailable lines are flagged and block checkout until fixed. |

## Checkout

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-CHK-01 | Only an authenticated Customer can complete checkout. | A guest is sent to authentication and returned to checkout with the cart merged. |
| BR-CHK-02 | An order needs a shipping address. | Fields: recipient name, phone, city, street, building/apartment, optional postal code and notes. Customers may save several addresses and one default. |
| BR-CHK-03 | Delivery charges are simple. | **A (DEC-012):** one flat fee, plus an optional free-delivery threshold compared with the subtotal after discount. Both are set by Admin. |
| BR-CHK-04 | A successful order is confirmed. | The confirmation shows order number, items, totals, address, payment method, order status, and payment status. |
| BR-CHK-05 | Duplicate orders are prevented. | Each checkout attempt carries a unique idempotency key. Repeating a request with the same key returns the original order. The cart is emptied in the same transaction that creates the order. |

If the total changes between review and submission (price, coupon, delivery charge, or tax), the order is not created and the Customer must confirm the new total (part of BR-PRC-02).

## Orders

### BR-ORD-01 — Order statuses (A, DEC-010)

| Status | Meaning |
|---|---|
| Pending Payment | Electronic order awaiting successful payment. Stock is reserved. |
| Confirmed | Accepted: COD order placed, or electronic payment succeeded. |
| Processing | Admin is preparing the order. |
| Shipped | Left the warehouse. |
| Delivered | Received by the Customer. Final. |
| Delivery Failed | Shipped but could not be delivered (e.g. refused or unreachable). Final; no returns workflow (BR-ORD-06). |
| Cancelled | Cancelled before shipment. Final. |

### BR-ORD-02 — Allowed transitions (A, DEC-010)

| From | To | Triggered by |
|---|---|---|
| (new, COD) | Confirmed | Order placement |
| (new, electronic) | Pending Payment | Order placement |
| Pending Payment | Confirmed | Verified payment success |
| Pending Payment | Cancelled | Customer, Admin, or payment window expiry |
| Confirmed | Processing | Admin |
| Confirmed | Cancelled | Customer or Admin |
| Processing | Shipped | Admin |
| Processing | Cancelled | Customer or Admin |
| Shipped | Delivered | Admin |
| Shipped | Delivery Failed | Admin |

All other transitions are rejected. Transitions are checked against the current stored status, so two simultaneous actions (e.g. cancel and ship) cannot both succeed.

### Other order rules

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-ORD-03 | Cancellation is allowed only before shipment. | Allowed from Pending Payment, Confirmed, and Processing. |
| BR-ORD-04 | — | Cancellation, in one transaction: restores stock (BR-INV-04), releases the coupon use, and updates the order payment status: unpaid → Voided; Paid → Refund Required **A (DEC-036).** A zero-total order has nothing to refund, so it becomes Voided. |
| BR-ORD-05 | Order history is unaffected by later price or configuration changes. | At placement the order stores: product and variant names, SKU, options, unit price, quantity, line total, coupon code and discount, delivery charge, tax rate and tax amount, grand total, currency, shipping address, and seller details for the invoice. These values are never recalculated or edited. |
| BR-ORD-06 | Delivery Failed exists and does not introduce returns management (DEC-010). | Stock is not returned automatically; Admin corrects it with a manual adjustment. Payment: unpaid → Voided; Paid → Refund Required (zero total → Voided). The coupon use stays counted. **A (DEC-039).** |

## Payments

### BR-PAY-01 — Order payment status (A, DEC-010, DEC-018)

One value per order, stored separately from order status. It summarizes whether the order has been paid; it is not the result of any single attempt.

| Status | Meaning |
|---|---|
| Pending | Not yet paid. Remains Pending after a failed attempt. |
| Paid | Payment succeeded (sandbox), cash collected, or the total is zero. |
| Voided | Order ended before any money was received. |
| Refund Required | Money was received for an order that will not be fulfilled. |
| Refunded | Admin recorded that the refund was handled outside the application. |

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-PAY-02 | Cash on Delivery is supported. | Payment stays Pending until the order is marked Delivered, which sets it to Paid. |
| BR-PAY-03 | A sandbox electronic payment is supported. | The result is accepted only through a server-verified notification from the sandbox provider, never from the browser redirect alone. Paid amount and currency must equal the order's. A mismatch does not confirm the order and is logged. **A (DEC-034).** |
| BR-PAY-04 | Duplicate payment processing is prevented. | Each provider transaction reference is processed once; repeats are acknowledged and ignored. An order has at most one successful payment applied. A new attempt is refused if the order is already Paid or not Pending Payment. |
| BR-PAY-05 | Failed payments are handled safely. | The attempt is recorded as Failed; the order stays Pending Payment with payment status Pending, and the Customer may retry until the payment window ends; then it is Cancelled and stock restored. A failure notification arriving after success changes only its own attempt, never a Paid order. |
| BR-PAY-06 | Late payments are handled safely. **A (DEC-019):** an additional successful charge on a Paid order never changes its Paid status. | A success arriving after cancellation never reopens the order or takes stock again; order payment status becomes Refund Required and is highlighted to Admin **A (DEC-036).**. An additional success on a Paid order is recorded as its own attempt, flagged as needing a refund, and highlighted to Admin; the order payment status stays Paid (**A, DEC-036:** the Admin records it). |
| BR-PAY-07 | No real money moves and no card details are stored. | Only sandbox credentials are ever configured. Card entry happens on the sandbox provider side; card data never reaches the application or its logs. |
| BR-PAY-08 | Payment attempt outcomes are recorded separately from the order payment status (DEC-018). | Each electronic attempt stores provider reference, amount, currency, outcome (Initiated, Succeeded, Failed), time, and a "needs refund" flag. An order may have many attempts. |

## Pricing, Coupons, Tax, Invoices

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-PRC-01 | Prices are per product variant, in ILS. | Prices are greater than zero with two decimals. Money is never computed with binary floating point. Rounding is half-up to 0.01. |
| BR-PRC-02 | The server performs all financial calculations. | (1) subtotal = Σ unit price × quantity; (2) discount from coupon on subtotal; (3) delivery charge per BR-CHK-03; (4) grand total = subtotal − discount + delivery; (5) tax included in total per BR-PRC-06. **A (DEC-020):** if the grand total is 0, no payment step or payment attempt occurs: the order is Confirmed with payment Paid. |
| BR-PRC-03 | Coupons are percentage or fixed amount. | Percentage 1–100. Fixed amount > 0. Discount is capped at the subtotal and does not apply to delivery. One coupon per order. Codes are unique and case-insensitive. **A (DEC-033).** |
| BR-PRC-04 | Coupons expire and are validated. | Valid only if active, within its start/expiry time, subtotal ≥ optional minimum, and usage below an optional total limit. Validated on application and again at order placement. **A (DEC-033).** |
| BR-PRC-05 | — | **A (DEC-033):** a use is counted at order placement inside the order transaction, so a limit cannot be exceeded concurrently; it is released on cancellation. A Delivery Failed order keeps its use (DEC-039). |
| BR-PRC-06 | Tax is basic and configurable. | **A (DEC-011):** one rate set by Admin (18% demonstration default). Displayed prices **include** tax. Tax portion = grand total × rate ÷ (100 + rate). |
| BR-PRC-07 | Basic invoices exist. **A (DEC-015):** a printable demonstration invoice without legal tax validity. | Created once when the order becomes Confirmed, with a unique sequential number, from the order snapshot only. If the order is later cancelled the invoice is marked Cancelled, not deleted. |

## Users and Authorization

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-USR-01 | Registration and login are secure. | Email is the unique identifier. Minimum password length 8. Passwords are stored only as salted hashes from a modern slow algorithm. Login attempts are rate-limited; errors do not reveal whether an email exists. |
| BR-USR-02 | Password recovery exists. | Single-use token, expires in 1 hour, stored hashed. The response is identical for known and unknown emails. A reset ends existing sessions. |
| BR-USR-03 | Roles are Admin and Customer, enforced on the server. | Public registration creates only Customers. Admin accounts are provisioned outside the UI. **A (DEC-037).** |
| BR-USR-04 | A Customer accesses only their own resources. | Applies to profile, addresses, cart, orders, invoices, and payments. Another user's resource is answered as not found. |
| BR-USR-05 | Admin has basic customer management. **A (DEC-021):** deactivation applies immediately to existing sessions. | List, search, view profile and orders, deactivate and reactivate. A deactivated Customer cannot log in or order; the next request on any existing session or token is rejected. Admin cannot see passwords. No hard delete. |

## Dashboard

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-DSH-01 | Sales, best sellers, and charts are shown. | **A (DEC-049):** revenue is attributed to the day the payment was **collected** (electronic: successful collection; Cash on Delivery: recorded collection), in Asia/Jerusalem days. **Gross collected revenue**, **refunds** and **net revenue** (gross − refunds) are distinct; total sales means net revenue. Duplicate or unapplied payments never count; zero-total orders add nothing. **A (DEC-056):** a refund reduces net revenue on the day it is **recorded**, not on the day of the original collection, so the gross figures of past days are never rewritten. Only refunds of charges that were counted as revenue are subtracted. Money owed back but not yet recorded stays in net revenue and appears in the count of refunds owed. The net revenue of a day can be negative. Chart = daily figures for the last 7 or 30 days. **A (DEC-014):** best sellers = units sold in orders with payment status Paid and order status not Cancelled. |
| BR-DSH-02 | Order count, customer count, and recent orders are shown. | **A (DEC-014):** total orders = all orders except Cancelled and Pending Payment. **A (DEC-049):** daily order counts use the order creation date. Total customers = all Customer accounts. Recent orders = latest 10 of any status. |

## Notifications, Logging, Settings, Localization

| ID | Rule (approved) | Proposed detail (P) |
|---|---|---|
| BR-NTF-01 | Basic order notifications are sent. | One channel: email. Events: order confirmed, shipped, delivered, cancelled. Sent in the Customer's language. A delivery failure never fails or rolls back the order. **A (DEC-035).** |
| BR-LOG-01 | Essential admin actions are logged. | Log actor, action, target, and time for changes to products, prices, stock, order and payment status, coupons, customer status, and settings. Read-only list; no secrets in entries. |
| BR-SET-01 | Admin edits store, inventory, shipping, tax, and notification settings. | Store: name, contact email, phone, address. Inventory: low-stock threshold. Shipping: fee, free threshold. Tax: rate. Notifications: on/off per order event. |
| BR-SET-02 | Settings changes are validated. | Amounts ≥ 0; tax rate 0–100; threshold is a non-negative integer; email format checked. An invalid change saves nothing. |
| BR-SET-03 | Secrets are never exposed through settings. | Secrets live only in server environment configuration; they are not stored in, returned by, or edited through the settings API. |
| BR-L10N-01 | English, Arabic, and Hebrew with RTL and LTR. | Interface text is fully translated; Arabic and Hebrew are RTL. **A (DEC-013, DEC-017):** catalog content requires English, with Arabic and Hebrew optional and falling back to English. English is the default language and the user's choice persists. |
