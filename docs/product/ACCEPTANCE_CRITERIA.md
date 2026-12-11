# Acceptance Criteria

Each criterion is pass/fail. The requirement mapping is in [FUNCTIONAL_REQUIREMENTS.md](FUNCTIONAL_REQUIREMENTS.md). Criteria that rely on a proposed rule (marked **P** in [BUSINESS_RULES.md](BUSINESS_RULES.md)) must be updated if the owner decides differently.

## Catalog

| ID | Criterion |
|---|---|
| AC-CAT-01 | Admin creates and edits a product. While Draft it is absent from storefront lists, search, and direct URL; after publishing it appears in all three. |
| AC-CAT-02 | Admin creates a brand and assigns it to a product; filtering by that brand returns the product. Deleting a brand in use is rejected. |
| AC-CAT-03 | Admin creates a main category and a subcategory. Filtering by the main category returns products of both. A third level is rejected. |
| AC-CAT-04 | A product with two variants lets the customer select either; the shown price and availability follow the selection. |
| AC-CAT-05 | Saving a variant whose SKU already exists (any letter case) is rejected with a field error. |
| AC-CAT-06 | Admin uploads images and sets the primary one, which appears in lists. A non-image or oversized file is rejected. |
| AC-CAT-07 | Changing one variant's price or stock leaves sibling variants unchanged. |
| AC-CAT-08 | With more products than one page, search, each filter, and each sort return correct results; pagination shows every match exactly once; a page size above the cap is limited. |
| AC-CAT-09 | After archiving a product it cannot be found or bought, and past orders containing it still display fully. |

## Inventory

| ID | Criterion |
|---|---|
| AC-INV-01 | Admin sees the available quantity for every variant. |
| AC-INV-02 | A +10 adjustment with a note raises stock by 10. An adjustment without a note, or one producing negative stock, is rejected. |
| AC-INV-03 | An adjustment, an order, and its cancellation each create one movement record with correct change and resulting quantity. |
| AC-INV-04 | With threshold 5, a variant at 5 is listed as low stock in Inventory and Dashboard; at 6 it is not. |
| AC-INV-05 | With stock 1, ten simultaneous orders for that variant produce exactly one order and nine out-of-stock errors; final stock is 0. |
| AC-INV-06 | An order with one available and one unavailable line is rejected as a whole; no stock changes. |

## Cart

| ID | Criterion |
|---|---|
| AC-CART-01 | A guest adds an item without logging in and still sees it after restarting the browser. |
| AC-CART-02 | Add, change quantity, and remove update the totals. Quantity 0, negative, or above stock is rejected. |
| AC-CART-03 | Guest cart {A:2, B:1} merged with account cart {A:1} gives {A:3, B:1}. If A has stock 2, the result is {A:2, B:1} with a notice. Logging in again does not add quantities twice. |
| AC-CART-04 | A Customer's cart is identical after logout and login on a second browser. |
| AC-CART-05 | A request carrying a modified price is ignored in favor of the stored price. If stock drops below the cart quantity, checkout is blocked with a message. |

## Checkout

| ID | Criterion |
|---|---|
| AC-CHK-01 | A guest starting checkout must authenticate, then returns to checkout with items intact. The order API rejects unauthenticated requests. |
| AC-CHK-02 | An order without a complete address is rejected; a saved address can be selected. |
| AC-CHK-03 | With fee 30 and free threshold 300, a discounted subtotal of 299.99 is charged 30 and 300.00 is charged 0. |
| AC-CHK-04 | Totals sent by the client are ignored. If a price changes after review, submission does not create an order and shows the new total. |
| AC-CHK-05 | A successful order shows a confirmation with order number, items, totals, address, payment method, and both statuses, and appears in My Orders. |
| AC-CHK-06 | Double-clicking submit, or replaying the request with the same idempotency key, results in exactly one order and one stock deduction. |

## Orders

| ID | Criterion |
|---|---|
| AC-ORD-01 | Every transition in BR-ORD-02 succeeds; every other one (e.g. Delivered → Processing) is rejected. |
| AC-ORD-02 | A Customer sees a paginated list of only their own orders and opens full details of each. |
| AC-ORD-03 | Cancelling a Confirmed or Processing order sets Cancelled, restores stock once, and releases the coupon use. A second cancel changes nothing. |
| AC-ORD-04 | Cancelling a Shipped or Delivered order is rejected for both Customer and Admin. |
| AC-ORD-05 | After changing the product name and price, tax rate, delivery fee, coupon, store details, and saved address, an earlier order and its invoice are unchanged. |
| AC-ORD-06 | Admin lists orders, filters by status, opens details, and advances status. |
| AC-ORD-07 | Admin marks a Shipped order Delivery Failed; it is shown as such to Admin and Customer, is no longer cancellable or advanceable, and no return or refund workflow is created. Marking any non-Shipped order Delivery Failed is rejected. |

## Payments

| ID | Criterion |
|---|---|
| AC-PAY-01 | A COD order is Confirmed with payment Pending; marking it Delivered sets payment to Paid. |
| AC-PAY-02 | A successful sandbox payment of the exact amount moves the order from Pending Payment to Confirmed and payment to Paid. A forged notification or wrong amount does not. |
| AC-PAY-03 | Order status and payment status are stored and displayed as two separate values. |
| AC-PAY-04 | Delivering the same success notification five times applies it once. Starting payment on an already Paid order is refused. |
| AC-PAY-05 | Inspection of the database, logs, and API traffic finds no card number or CVV, and only sandbox credentials are configured. |
| AC-PAY-06 | After a failed attempt, that attempt shows Failed while the order stays Pending Payment with payment status Pending; a retry within the window can succeed. |
| AC-PAY-07 | An unpaid order is Cancelled after the payment window and its stock and coupon use are restored. |
| AC-PAY-08 | A success notification for a Cancelled order leaves it Cancelled, leaves stock unchanged, sets payment to Refund Required, and shows it to Admin. |
| AC-PAY-09 | An order with two failed attempts and one successful one shows three attempt records with their own outcomes and a single order payment status of Paid. |
| AC-PAY-10 | A second success notification with a different provider reference for a Paid order leaves order status and order payment status (Paid) unchanged, records a second attempt flagged as needing a refund, shows it to Admin, and does not change sales totals or stock. A later failure notification also leaves Paid unchanged. |

## Pricing

| ID | Criterion |
|---|---|
| AC-PRC-01 | Variant prices show in ILS with two decimals; zero or negative prices are rejected. |
| AC-PRC-02 | On subtotal 200.00, a 10% coupon gives 20.00 off; a fixed 250.00 coupon gives 200.00 off, with delivery still charged. A second coupon replaces the first. |
| AC-PRC-03 | Expired, inactive, not-yet-started, below-minimum, and used-up coupons are each rejected with a reason. Two simultaneous orders for the last use: only one gets the discount. |
| AC-PRC-04 | With rate 18, subtotal 200.00, 10% coupon, and delivery 30.00: total is 210.00 and included tax is 32.03. A new rate applies only to later orders. |
| AC-PRC-05 | A Confirmed order has exactly one downloadable or printable invoice matching the order totals, with a unique number. Cancelling marks it Cancelled. |
| AC-PRC-06 | An order whose grand total is 0.00 (e.g. a 100% coupon with delivery at 0) skips the payment step, is Confirmed with payment Paid under either payment method, creates no payment attempt, deducts stock, has one invoice showing 0.00, and adds 0.00 to total sales. A client claiming a zero total for a non-zero order is rejected. |

## Users and Authorization

| ID | Criterion |
|---|---|
| AC-USR-01 | A visitor registers, logs out, and logs in. A duplicate email is rejected. Repeated wrong passwords are rate-limited. |
| AC-USR-02 | A reset link sets a new password once; reuse or use after 1 hour fails. Unknown emails get the same response as known ones. |
| AC-USR-03 | A Customer edits their profile and adds, edits, deletes, and sets a default address. |
| AC-USR-04 | Admin searches Customers, views their orders, and deactivates one, who then cannot log in; reactivation restores access. |
| AC-USR-05 | Every admin API endpoint rejects anonymous requests and Customer requests. Registration cannot set the Admin role. |
| AC-USR-06 | Customer A requesting Customer B's order, invoice, address, or payment by ID receives no data and cannot modify it. |
| AC-USR-07 | A Customer with an active session is deactivated by Admin; their very next authenticated request (including order placement) is rejected and no order or change results. After reactivation they must log in again. |

## Dashboard

| ID | Criterion |
|---|---|
| AC-DSH-01 | For a known data set, gross collected revenue equals the sum of collected order totals, refunds equals the recorded refunds of those collections, and total sales (net) equals gross minus refunds. |
| AC-DSH-02 | Total orders and total customers match the definitions in BR-DSH-02 for the same data set. |
| AC-DSH-03 | A new order appears first in recent orders after refresh; at most 10 are listed. |
| AC-DSH-04 | Best sellers are ordered by units sold, excluding unpaid and Cancelled orders. |
| AC-DSH-05 | The sales chart shows daily values for 7 and 30 days that sum to the matching gross, refunded and net figures, with a text or table alternative. |
| AC-DSH-06 | An order placed on one Asia/Jerusalem day and collected on the next counts in the order count of the first day and in the revenue of the second, including around midnight. |
| AC-DSH-07 | A duplicate charge, a late payment, their refunds, and a zero-total order leave gross and net revenue unchanged. |
| AC-DSH-08 | A refund recorded on a later Asia/Jerusalem day than its collection, including just after midnight, reduces net revenue on the day it was recorded; the gross, refund and net figures of the collection day do not change. A day with more refunds than collections shows negative net revenue. |

## Notifications, Log, Settings

| ID | Criterion |
|---|---|
| AC-NTF-01 | Each enabled order event produces one message in the Customer's language; a disabled event produces none; a mail failure leaves the order successful. |
| AC-LOG-01 | Each action type in BR-LOG-01 creates an entry with actor, target, and time that Admin can view and cannot edit. |
| AC-SET-01 | Admin changes each setting in BR-SET-01 and the storefront or later orders reflect it. |
| AC-SET-02 | Negative fee, tax rate 101, non-integer threshold, and malformed email are rejected and nothing is saved. |
| AC-SET-03 | No settings page or API response contains a password, key, token, or connection string. |

## Quality

The viewport widths in AC-NFR-08 are approved (DEC-022). AC-NFR-16 and the wider targets in [QUALITY_GATES.md](../testing/QUALITY_GATES.md) are approved as initial engineering acceptance criteria (DEC-038, DEC-050). They are targets; what has been measured so far is in the [performance audit](../reports/audit/PERFORMANCE_AUDIT_REPORT.md).

| ID | Criterion |
|---|---|
| AC-NFR-01 | Phase 03 documents a single deployable backend with clear module boundaries; linting passes and review finds no duplicated business logic. |
| AC-NFR-02 | Schema is documented, changes are made through versioned migrations, and keys, foreign keys, and uniqueness/non-negative constraints enforce data integrity. |
| AC-NFR-03 | All endpoints are documented, use consistent HTTP methods, status codes, and one error format. |
| AC-NFR-04 | Passwords are hashed with a modern slow algorithm; tokens or sessions expire and are invalidated on logout; no auth token is readable by page scripts where avoidable. |
| AC-NFR-05 | Every endpoint validates input on the server and rejects invalid data with a 4xx and field messages, never a 5xx. |
| AC-NFR-06 | Forcing a failure midway through order placement or cancellation leaves stock, coupon use, order, and payment unchanged. |
| AC-NFR-07 | A checklist review against the OWASP Top 10 and a dependency scan have no unresolved high or critical findings; production traffic uses HTTPS. |
| AC-NFR-08 | Every primary page works without horizontal page scrolling or hidden functions at 320, 390, 430, 768, 1024, 1440, 1920, and 3840 px widths. |
| AC-NFR-09 | Automated accessibility scans report no serious or critical violations, and checkout and product management are completable by keyboard alone; manual WCAG 2.2 AA checks cover focus, contrast, and labels. |
| AC-NFR-10 | Every page is readable in light and dark themes with AA contrast; the choice persists. |
| AC-NFR-11 | Every interface string, including errors and emails, exists in all three languages; switching changes the language without losing the cart. |
| AC-NFR-12 | Arabic and Hebrew render right-to-left with mirrored layout; English renders left-to-right; SKUs, numbers, and prices stay readable. |
| AC-NFR-13 | All amounts are stored and displayed as ILS. |
| AC-NFR-14 | Every data view has loading, empty, and error states, and every submitting action shows success or error feedback. |
| AC-NFR-15 | Automated unit, integration, and end-to-end tests pass in one command and include AC-INV-05, AC-CHK-06, AC-PAY-04, AC-PAY-08, AC-PRC-04, and AC-USR-06. |
| AC-NFR-16 | On the demo data set, product list and detail reach Largest Contentful Paint ≤ 2.5 s on a simulated mid-range mobile, and 95% of read API requests finish within 500 ms. |
| AC-NFR-17 | The README lets a new developer set up, test, and run the project, and links architecture and API documentation. |
| AC-NFR-18 | A public deployment with seeded demo data completes browse → order → admin fulfilment using sandbox payment only, and demo data can be reset. |
