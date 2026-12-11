# Product Scope

Status: **Approved** (see DEC-001 and DEC-002 in [DECISIONS.md](../../DECISIONS.md)).

## Objective

A compact, professional, full-stack e-commerce application built from scratch as a Mid-Level Software Engineer portfolio project. Success is measured by engineering quality, not feature count.

## Product

A single-vendor store with one warehouse.

| Part | Users | Purpose |
|---|---|---|
| Customer Storefront | Guests, Customers | Browse, buy, track orders |
| Admin Dashboard | Admin | Manage catalog, stock, orders, customers, coupons, settings |
| Shared Backend API | Both front ends | REST API; owns all business rules and authorization |
| Shared Database | Backend only | Single source of truth |

The 16 primary page groups are listed in [PAGE_INVENTORY.md](PAGE_INVENTORY.md). They do not limit necessary subpages, dialogs, or application states.

## Actors

| Actor | Description |
|---|---|
| Guest | Unauthenticated visitor. Can browse and keep a cart; cannot complete checkout. Not an application role. |
| Customer | Application role. Buys products and manages only their own data. |
| Admin | Application role. Operates the store. |

## In Scope

| Area | Requirement IDs |
|---|---|
| Product catalog | FR-CAT-* |
| Inventory | FR-INV-* |
| Shopping cart | FR-CART-* |
| Checkout | FR-CHK-* |
| Orders | FR-ORD-* |
| Payments (Cash on Delivery, sandbox electronic) | FR-PAY-* |
| Pricing, coupons, tax, invoices | FR-PRC-* |
| Customers and authorization | FR-USR-* |
| Dashboard | FR-DSH-* |
| Notifications, activity log, settings | FR-NTF-*, FR-LOG-*, FR-SET-* |
| Quality attributes | NFR-* |

Excluded features are listed in [OUT_OF_SCOPE.md](OUT_OF_SCOPE.md).

## Roadmap

1. Requirements & Scope
2. UI/UX Design
3. Architecture & Database
4. Implementation
5. Testing & Review
6. GitHub & Deployment

Security, testing, accessibility, and documentation are addressed in every phase. Each phase starts only with owner approval. Current state: [PROJECT_STATUS.md](../../PROJECT_STATUS.md).

## Technical Design

Stack, architecture and database were decided in Phase 03 (DEC-028 to DEC-031): see the [architecture index](../architecture/README.md).
