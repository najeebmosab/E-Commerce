# Requirements and Traceability

All `FR-*` and `NFR-*` items are **approved** scope. The linked business rules may be approved or only proposed; each rule states which in [BUSINESS_RULES.md](BUSINESS_RULES.md).

This file is the traceability matrix: requirement → business rules → pages ([PAGE_INVENTORY.md](PAGE_INVENTORY.md)) → acceptance criteria ([ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md)). `All` means every page; `—` means no specific rule or page.

## Product Catalog

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-CAT-01 | Admin manages products; customers browse them. | BR-CAT-01 | PG-S01, PG-S02, PG-S03, PG-A02 | AC-CAT-01 |
| FR-CAT-02 | Admin manages brands; a product can be assigned a brand. | BR-CAT-06 | PG-S02, PG-S03, PG-A02 | AC-CAT-02 |
| FR-CAT-03 | Main categories and subcategories. | BR-CAT-02, BR-CAT-06 | PG-S01, PG-S02, PG-A03 | AC-CAT-03 |
| FR-CAT-04 | Products support simple variants. | BR-CAT-03 | PG-S03, PG-A02 | AC-CAT-04 |
| FR-CAT-05 | Every variant has a unique SKU. | BR-CAT-04 | PG-A02, PG-A04 | AC-CAT-05 |
| FR-CAT-06 | Products have images. | BR-CAT-05 | PG-S01, PG-S02, PG-S03, PG-A02 | AC-CAT-06 |
| FR-CAT-07 | Price and stock are held per variant. | BR-CAT-03, BR-PRC-01, BR-INV-01 | PG-S03, PG-A02, PG-A04 | AC-CAT-07 |
| FR-CAT-08 | Product search, filtering, sorting, and pagination. | BR-CAT-07 | PG-S02, PG-A02 | AC-CAT-08 |
| FR-CAT-09 | Products are Draft, Published, or Archived. | BR-CAT-01, BR-CAT-08 | PG-S02, PG-S03, PG-A02 | AC-CAT-01, AC-CAT-09 |

## Inventory

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-INV-01 | Stock quantities per variant in a single warehouse. | BR-INV-01 | PG-A04 | AC-INV-01 |
| FR-INV-02 | Admin adjusts stock. | BR-INV-01, BR-INV-05 | PG-A04 | AC-INV-02 |
| FR-INV-03 | Basic stock movement history. | BR-INV-05 | PG-A04 | AC-INV-03 |
| FR-INV-04 | Low-stock indicators. | BR-INV-06 | PG-A01, PG-A04 | AC-INV-04 |
| FR-INV-05 | No overselling, including under concurrent purchases. | BR-INV-02, BR-INV-03, BR-INV-04 | PG-S05, PG-A04 | AC-INV-05, AC-INV-06 |

## Shopping Cart

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-CART-01 | Guest and authenticated carts. | BR-CART-01 | PG-S03, PG-S04 | AC-CART-01 |
| FR-CART-02 | Add items, remove items, and update quantities. | BR-CART-02 | PG-S03, PG-S04 | AC-CART-02 |
| FR-CART-03 | Guest cart merges into the account cart after authentication. | BR-CART-03 | PG-S04, PG-S08 | AC-CART-03 |
| FR-CART-04 | Authenticated cart persists. | BR-CART-01 | PG-S04 | AC-CART-04 |
| FR-CART-05 | Backend validates prices and stock. | BR-CART-02, BR-CART-04 | PG-S04, PG-S05 | AC-CART-05 |

## Checkout

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-CHK-01 | Authentication is required to complete checkout. | BR-CHK-01 | PG-S05, PG-S08 | AC-CHK-01 |
| FR-CHK-02 | Customer provides a shipping address. | BR-CHK-02 | PG-S05, PG-S07 | AC-CHK-02 |
| FR-CHK-03 | Simple delivery charges. | BR-CHK-03 | PG-S05, PG-A08 | AC-CHK-03 |
| FR-CHK-04 | Customer can apply a coupon. | BR-PRC-03, BR-PRC-04 | PG-S05 | AC-PRC-02, AC-PRC-03 |
| FR-CHK-05 | All financial calculations happen on the server. | BR-PRC-01, BR-PRC-02 | PG-S04, PG-S05 | AC-CHK-04, AC-PRC-06 |
| FR-CHK-06 | Customer receives an order confirmation. | BR-CHK-04 | PG-S05, PG-S06 | AC-CHK-05 |
| FR-CHK-07 | Duplicate orders are prevented. | BR-CHK-05 | PG-S05 | AC-CHK-06 |

## Orders

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-ORD-01 | Simple order lifecycle. | BR-ORD-01, BR-ORD-02, BR-ORD-06 | PG-S06, PG-A05 | AC-ORD-01, AC-ORD-07 |
| FR-ORD-02 | Customer views their order history and order details. | BR-USR-04 | PG-S06 | AC-ORD-02 |
| FR-ORD-03 | Orders can be cancelled before shipment. | BR-ORD-03, BR-ORD-04 | PG-S06, PG-A05 | AC-ORD-03, AC-ORD-04 |
| FR-ORD-04 | Historical order information, including prices, is preserved. | BR-ORD-05, BR-CAT-08 | PG-S06, PG-A05 | AC-ORD-05 |
| FR-ORD-05 | Admin views and manages orders. | BR-ORD-01, BR-ORD-02 | PG-A05 | AC-ORD-06 |

## Payments

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-PAY-01 | Cash on Delivery. | BR-PAY-02 | PG-S05, PG-A05 | AC-PAY-01 |
| FR-PAY-02 | Sandbox electronic payment. | BR-PAY-03 | PG-S05, PG-S06 | AC-PAY-02 |
| FR-PAY-03 | Payment status is separate from order status. | BR-PAY-01, BR-PAY-08 | PG-S06, PG-A05 | AC-PAY-03, AC-PAY-09 |
| FR-PAY-04 | A payment is never processed twice. | BR-PAY-04, BR-PAY-06 | PG-S05, PG-A05 | AC-PAY-04, AC-PAY-10 |
| FR-PAY-05 | No real financial transactions and no storage of card details. | BR-PAY-07 | PG-S05 | AC-PAY-05 |
| FR-PAY-06 | Failed and late payments are handled safely. | BR-PAY-05, BR-PAY-06, BR-INV-04 | PG-S06, PG-A05 | AC-PAY-06, AC-PAY-07, AC-PAY-08 |

## Pricing, Coupons, Tax, Invoices

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-PRC-01 | Product and variant prices. | BR-PRC-01 | PG-S02, PG-S03, PG-A02 | AC-PRC-01 |
| FR-PRC-02 | Admin manages percentage and fixed-amount coupons. | BR-PRC-03 | PG-A07 | AC-PRC-02 |
| FR-PRC-03 | Coupons expire and are validated. | BR-PRC-04, BR-PRC-05 | PG-S05, PG-A07 | AC-PRC-03 |
| FR-PRC-04 | Basic configurable tax. | BR-PRC-06 | PG-S05, PG-A08 | AC-PRC-04 |
| FR-PRC-05 | Basic invoices. | BR-PRC-07 | PG-S06, PG-A05 | AC-PRC-05 |

## Customers and Authorization

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-USR-01 | Registration and login. | BR-USR-01 | PG-S08 | AC-USR-01 |
| FR-USR-02 | Password recovery. | BR-USR-02 | PG-S08 | AC-USR-02 |
| FR-USR-03 | Customer manages profile and addresses. | BR-USR-04, BR-CHK-02 | PG-S07 | AC-USR-03 |
| FR-USR-04 | Basic administrative customer management. | BR-USR-05 | PG-A06 | AC-USR-04, AC-USR-07 |
| FR-USR-05 | Exactly two application roles: Admin and Customer. | BR-USR-03 | PG-S08, PG-A01–PG-A08 | AC-USR-05 |
| FR-USR-06 | Server-side authorization and resource ownership enforcement. | BR-USR-03, BR-USR-04 | All | AC-USR-05, AC-USR-06 |

## Dashboard

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-DSH-01 | Total sales. | BR-DSH-01 | PG-A01 | AC-DSH-01, AC-DSH-06, AC-DSH-07, AC-DSH-08 |
| FR-DSH-02 | Total orders. | BR-DSH-02 | PG-A01 | AC-DSH-02 |
| FR-DSH-03 | Total customers. | BR-DSH-02 | PG-A01 | AC-DSH-02 |
| FR-DSH-04 | Low-stock products. | BR-INV-06 | PG-A01 | AC-INV-04 |
| FR-DSH-05 | Recent orders. | BR-DSH-02 | PG-A01 | AC-DSH-03 |
| FR-DSH-06 | Best-selling products. | BR-DSH-01 | PG-A01 | AC-DSH-04 |
| FR-DSH-07 | Basic sales charts. | BR-DSH-01 | PG-A01 | AC-DSH-05, AC-DSH-08 |

## Notifications, Activity Log, Settings

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| FR-NTF-01 | Basic order notifications. | BR-NTF-01 | PG-S05, PG-S06, PG-A08 | AC-NTF-01 |
| FR-LOG-01 | Essential administrative activity logging. | BR-LOG-01 | PG-A08 | AC-LOG-01 |
| FR-SET-01 | Store information settings. | BR-SET-01 | PG-S01, PG-A08 | AC-SET-01 |
| FR-SET-02 | Basic inventory, shipping, tax, and notification settings. | BR-SET-01, BR-INV-06, BR-CHK-03, BR-PRC-06 | PG-A08 | AC-SET-01 |
| FR-SET-03 | Configuration changes are validated. | BR-SET-02 | PG-A08 | AC-SET-02 |
| FR-SET-04 | Application settings never expose secrets. | BR-SET-03 | PG-A08 | AC-SET-03 |

## Quality Requirements

| ID | Requirement | Rules | Pages | Acceptance |
|---|---|---|---|---|
| NFR-01 | Clean, proportionate architecture; maintainable, reusable code; no unnecessary abstractions, microservices, or infrastructure. | — | — | AC-NFR-01 |
| NFR-02 | Professional database design. | — | — | AC-NFR-02 |
| NFR-03 | REST API. | — | — | AC-NFR-03 |
| NFR-04 | Secure authentication, authorization, password hashing, and token management. | BR-USR-01, BR-USR-02, BR-USR-03 | PG-S08 | AC-NFR-04 |
| NFR-05 | Input validation. | — | All | AC-NFR-05 |
| NFR-06 | Transactional consistency across orders, stock, coupons, and payments. | BR-INV-03, BR-CHK-05, BR-PAY-04 | — | AC-NFR-06 |
| NFR-07 | OWASP-aligned security practices. | BR-SET-03, BR-PAY-07 | All | AC-NFR-07 |
| NFR-08 | Responsive UI on mobile, tablet, and desktop. | — | All | AC-NFR-08 |
| NFR-09 | Accessibility targeting WCAG 2.2 AA. | — | All | AC-NFR-09 |
| NFR-10 | Light and dark themes. | — | All | AC-NFR-10 |
| NFR-11 | English, Arabic, and Hebrew. | BR-L10N-01 | All | AC-NFR-11 |
| NFR-12 | RTL and LTR layout support. | BR-L10N-01 | All | AC-NFR-12 |
| NFR-13 | ILS is the base currency. | BR-PRC-01 | All | AC-NFR-13 |
| NFR-14 | Loading, empty, success, and error states. | — | All | AC-NFR-14 |
| NFR-15 | Automated testing. | — | — | AC-NFR-15 |
| NFR-16 | Performance optimization. | BR-CAT-07 | All | AC-NFR-16 |
| NFR-17 | Professional GitHub documentation. | — | — | AC-NFR-17 |
| NFR-18 | Live demo readiness. | BR-PAY-07 | All | AC-NFR-18 |
