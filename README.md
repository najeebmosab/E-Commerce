# e-ecommerc

A compact full-stack e-commerce application: a customer storefront and an admin dashboard for a single store with one warehouse, backed by a shared REST API and database.

> **Status: architecture designed, implementation not started.** There is no application code or database yet. See [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Planned Features

- Product catalog with categories, brands, and variants
- Inventory with overselling protection
- Guest and account carts
- Checkout with coupons, tax, delivery charges, and invoices
- Cash on Delivery and sandbox electronic payment (no real money)
- Admin dashboard for products, stock, orders, customers, coupons, and settings
- English, Arabic, and Hebrew; RTL/LTR; light and dark themes; WCAG 2.2 AA target

## Planned Technology

Angular 21 and PrimeNG · ASP.NET Core 10 Web API · Entity Framework Core 10 · SQL Server · xUnit, Vitest, Playwright. Pragmatic Clean Architecture. [Versions and compatibility](docs/architecture/TECHNOLOGY_STACK.md).

## Documentation

| Document | Content |
|---|---|
| [Product scope](docs/product/PRODUCT_SCOPE.md) | Objective, actors, scope, roadmap |
| [Requirements and traceability](docs/product/FUNCTIONAL_REQUIREMENTS.md) | All requirement IDs and their links |
| [Business rules](docs/product/BUSINESS_RULES.md) | Approved rules and proposed details |
| [Acceptance criteria](docs/product/ACCEPTANCE_CRITERIA.md) | Testable criteria |
| [Page inventory](docs/product/PAGE_INVENTORY.md) | Pages and workflows |
| [Out of scope](docs/product/OUT_OF_SCOPE.md) | Deferred features |
| [Decisions](DECISIONS.md) | Approved decisions and open questions |
| [Next tasks](NEXT_TASKS.md) | What happens next |
| [Architecture index](docs/architecture/README.md) | System, backend, frontend, database, API, security, testing |
| [API contract](docs/api/openapi.yaml) | OpenAPI 3.1 |
| [Database schema](docs/database/schema.sql) | SQL Server schema reference |
| [Implementation roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md) | Nine implementation stages |
| [Phase 03 report](docs/reports/PHASE_03_ARCHITECTURE_REPORT.md) | Architecture results (Arabic) |
| [Phase 02 closure](docs/reports/PHASE_02C_CLOSURE_REPORT.md) | Design approval (Arabic) |
| [Final design system](docs/design/final/DESIGN_SYSTEM.md) | Tokens, type, layout, accessibility rules |
| [Components](docs/design/final/COMPONENT_CATALOG.md) and [pages](docs/design/final/PAGE_DESIGN_SPECIFICATIONS.md) | Component catalog and all 16 page designs |
| [Phase 02C report](docs/reports/PHASE_02C_FINAL_DESIGN_REPORT.md) | Final design results and preview instructions (Arabic) |
| [Visual concepts](docs/design/concepts/CONCEPT_COMPARISON.md) | Three design directions and how to preview them |
| [Refined design](docs/design/concepts/concept-b-refined/DESIGN_IMPROVEMENTS.md) | Concept B after refinement, with screenshots |
| [Phase 02B report](docs/reports/PHASE_02B_VISUAL_REFINEMENT_REPORT.md) | Refinement results (Arabic) |
| [Phase 01 closure](docs/reports/PHASE_01_CLOSURE_REPORT.md) | Approved decisions (Arabic) |
| [Phase 02A report](docs/reports/PHASE_02A_VISUAL_EXPLORATION_REPORT.md) | Visual exploration results (Arabic) |
| [Phase 01 report](docs/reports/PHASE_01_REPORT.md) | Summary and validation (Arabic) |
| [Agent handoff](docs/handoff/MAIN_AGENT_HANDOFF.md) | Context for continuing the work |

Setup and run instructions will be added during implementation.
