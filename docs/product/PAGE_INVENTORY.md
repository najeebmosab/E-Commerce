# Page Inventory

16 approved primary page groups. The subpages, dialogs, and states listed are **proposed** and will be refined in UI/UX Design. Requirement links per page are the reverse view of [FUNCTIONAL_REQUIREMENTS.md](FUNCTIONAL_REQUIREMENTS.md).

Every page needs loading, empty, success, and error states (NFR-14) and follows NFR-08 to NFR-13.

## Customer Storefront

| ID | Page | Access | Subpages, dialogs, key states | Main requirements |
|---|---|---|---|---|
| PG-S01 | Home | Public | Category entry points, newest products, search, language and theme switch, store contact info | FR-CAT-01, FR-CAT-03, FR-SET-01 |
| PG-S02 | Products | Public | Search, filters, sort, pagination; no-results state | FR-CAT-08, FR-CAT-03, FR-CAT-02 |
| PG-S03 | Product Details | Public | Image gallery, variant selector, add to cart; out of stock; unavailable product | FR-CAT-04, FR-CAT-06, FR-CAT-07, FR-CART-02 |
| PG-S04 | Shopping Cart | Public | Quantity edit, remove; empty cart; price-changed and stock-capped notices | FR-CART-01 to FR-CART-05 |
| PG-S05 | Checkout | Customer | Address, coupon, payment method, review; sandbox payment step; confirmation; payment failed; total-changed | FR-CHK-01 to FR-CHK-07, FR-PAY-01, FR-PAY-02 |
| PG-S06 | My Orders | Customer (own) | List; order details; cancel dialog; retry payment; invoice view; delivery-failed state | FR-ORD-02, FR-ORD-03, FR-PAY-06, FR-PRC-05 |
| PG-S07 | My Profile | Customer (own) | Profile edit, change password, address book | FR-USR-03 |
| PG-S08 | Authentication | Public | Register, login, forgot password, reset password; invalid or expired link; deactivated account | FR-USR-01, FR-USR-02, FR-CART-03 |

## Admin Dashboard

All pages require the Admin role. Admin signs in through PG-S08 or an equivalent admin login screen (decide in UI/UX).

| ID | Page | Subpages, dialogs, key states | Main requirements |
|---|---|---|---|
| PG-A01 | Dashboard | Totals, sales chart, low stock, recent orders, best sellers, Refund Required alert | FR-DSH-01 to FR-DSH-07 |
| PG-A02 | Products | List with search and status filter; create/edit; variants; images; brand management; archive dialog | FR-CAT-01, FR-CAT-02, FR-CAT-04 to FR-CAT-09, FR-PRC-01 |
| PG-A03 | Categories | Category tree; create/edit; delete blocked when in use | FR-CAT-03 |
| PG-A04 | Inventory | Stock list; low-stock filter; adjust dialog; movement history | FR-INV-01 to FR-INV-04 |
| PG-A05 | Orders | List and filters; details; status actions (including delivery failed); cancel; order payment status and payment attempts; mark refunded; invoice | FR-ORD-01, FR-ORD-03, FR-ORD-05, FR-PAY-03, FR-PAY-06 |
| PG-A06 | Customers | List and search; details with orders; deactivate/reactivate | FR-USR-04 |
| PG-A07 | Coupons | List; create/edit; deactivate; expired state | FR-PRC-02, FR-PRC-03 |
| PG-A08 | Settings | Store, inventory, shipping, tax, notifications; activity log tab | FR-SET-01 to FR-SET-04, FR-LOG-01 |

## Workflow Coverage

| Workflow | Pages |
|---|---|
| Discover and add to cart | PG-S01 → PG-S02 → PG-S03 → PG-S04 |
| Guest purchase | PG-S04 → PG-S08 → PG-S05 → PG-S06 |
| Failed payment retry | PG-S05 → PG-S06 |
| Cancel an order | PG-S06 or PG-A05 |
| Recover password | PG-S08 |
| Manage account | PG-S07 |
| Publish a product | PG-A03 → PG-A02 → PG-A04 |
| Fulfil an order | PG-A01 → PG-A05 |
| Resolve a late payment | PG-A01 → PG-A05 |
| Run a promotion | PG-A07 |
| Manage a customer | PG-A06 |
| Configure the store | PG-A08 |
