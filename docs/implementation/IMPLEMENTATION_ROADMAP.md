# Implementation Roadmap (Phase 04)

Nine stages, built in order. Each ends with the [common gate](../testing/QUALITY_GATES.md#gate-at-the-end-of-every-implementation-stage) and the owner's review before the next starts. **All nine stages are closed; the roadmap is complete** (Stage 09 closed 2026-12-19, [closure](../reports/STAGE_09_CLOSURE_REPORT.md); [status](../../PROJECT_STATUS.md)). Stage status: 01 ✅, 02 ✅, 03 ✅, 04 ✅, 05 ✅, 06 ✅, 07 ✅, 08 ✅, 09 ✅. No time estimates are given.

```mermaid
flowchart LR
    S1[01 Foundation] --> S2[02 Identity + i18n] --> S3[03 Design system] --> S4[04 Catalog] --> S5[05 Inventory] --> S6[06 Account + cart] --> S7[07 Checkout + payments] --> S8[08 Admin] --> S9[09 Hardening]
```

The recommended order is kept. One dependency note: the sign-in **screens** need design-system components, so Stage 02 delivers authentication in the backend and the frontend session logic with plain forms, and Stage 03 gives them their final design.

**Definition of Done, every stage:** code and tests merged; acceptance criteria listed for the stage pass; warnings-as-errors build and lint clean; interface text exists in three languages; `openapi.yaml`, schema reference and docs match the code; no secret in the repository; common gate passed.

## Stage 01 — Foundation and development environment

| | |
|---|---|
| Objective | An empty but running, tested, correctly structured application |
| Scope | Git repository and `.gitignore` (first Git initialisation; needs owner go-ahead); solution and four projects; Angular 21 workspace via `npx @angular/cli@21`; exact versions and lock files; configuration and user secrets; DbContext, first migration with the whole schema, reference seed; health endpoint; error handling and correlation ids; test projects with the SQL Server fixture; one-command test script |
| Dependencies | Owner: .NET patch update (recommended), SQL Server instance choice |
| Deliverables | Running app showing a placeholder page; database created from migrations; README setup steps |
| Acceptance | AC-NFR-02 (schema through migrations); parity with `schema.sql`; architecture test passes |
| Tests | T-DB-01, dependency-direction test, health test, one Vitest and one Playwright smoke test |
| Security checks | SEC-17 (secrets), SEC-21 (audit and licences) |
| Review gate | Versions match the stack document; migration reviewed |

## Stage 02 — Identity, authentication, authorization, localization

| | |
|---|---|
| Objective | Secure accounts and a three-language shell |
| Scope | Identity, bootstrap admin command, register, sign-in, refresh rotation, sign-out, password recovery with file e-mail, profile; policies; rate limiting; CSRF; security headers; audit service; frontend session store, interceptors, guards, language service, direction, translation loading |
| Dependencies | 01 |
| Deliverables | All `/auth` endpoints, `/me` and `/me/password` (the address book, `/me/addresses`, is Stage 06); sign-in, register, forgot and reset working end to end |
| Acceptance | AC-USR-01, AC-USR-02, AC-USR-05, AC-NFR-04 |
| Tests | T-AUTH-01–04; translation key parity; guard and interceptor tests |
| Security checks | SEC-01–06, SEC-08, SEC-20 |
| Review gate | Security review of the session design as built |

## Stage 03 — Design system, application shell, shared components

**Closed 2026-12-12** ([closure](../reports/STAGE_03_CLOSURE_REPORT.md); [plan](STAGE_03_PLAN.md)).

| | |
|---|---|
| Objective | The approved design as Angular components |
| Scope | Full token and base styles, fonts, Bootstrap Icons, Bootstrap and ng-bootstrap theming on the Stage 01 base; storefront and admin shells and navigation; shared components from the catalog; loading, empty, error states; themes; final auth screens |
| Dependencies | 02 |
| Deliverables | A component gallery route (development only); styled shells and auth pages |
| Acceptance | AC-NFR-08, AC-NFR-10, AC-NFR-12 for shells and auth |
| Tests | Component tests; axe and eight-width runs on available pages; visual comparison with the prototype screenshots |
| Security checks | CSP works with ng-bootstrap; no `bypassSecurityTrust` |
| Review gate | Owner visual comparison with the prototype |

## Stage 04 — Catalog, categories, brands, variants, images

Detailed plan, not yet authorised: [STAGE_04_PLAN.md](STAGE_04_PLAN.md).

| | |
|---|---|
| Objective | Admin manages the catalog; everyone browses it |
| Scope | Category, brand, product, option, variant and image endpoints and pages (PG-A02, PG-A03); storefront home, list, product (PG-S01–S03); search, filters, sort, pagination; upload pipeline; translations; demo catalog seed |
| Dependencies | 03 |
| Deliverables | A browsable three-language catalog |
| Acceptance | AC-CAT-01–09, AC-PRC-01 |
| Tests | Integration tests for every endpoint; T-CAT-01; E2E-04 |
| Security checks | SEC-15, SEC-16, SEC-19 |
| Review gate | Query count and list performance spot check |

## Stage 05 — Inventory and stock management

| | |
|---|---|
| Objective | Accurate stock with history |
| Scope | Inventory list, adjustments, movements, low-stock threshold (PG-A04) |
| Dependencies | 04 (variants) |
| Deliverables | `/admin/inventory` endpoints and page |
| Acceptance | AC-INV-01, AC-INV-02, AC-INV-04; adjustment part of AC-INV-03 |
| Tests | T-INV-01; parallel adjustments never go negative |
| Security checks | Admin-only (matrix test) |
| Review gate | Movement history reconciles with quantities |

## Stage 06 — Customer accounts and shopping cart

Detailed plan, not yet authorised: [STAGE_06_PLAN.md](STAGE_06_PLAN.md).

| | |
|---|---|
| Objective | Addresses, guest and customer carts |
| Scope | Address book and profile (PG-S07); guest cart in the browser, server cart, preview, merge (PG-S04) |
| Dependencies | 02, 04, 05 |
| Deliverables | Cart that survives restarts and follows the account |
| Acceptance | AC-USR-03, AC-CART-01–05 |
| Tests | Merge rules (unit and integration) |
| Security checks | SEC-07 for addresses and cart |
| Review gate | — |

## Stage 07 — Checkout, orders, coupons, simulated payments

The largest and riskiest stage. Built in four steps, each tested before the next: (a) price calculation and coupons, (b) order placement with Cash on Delivery, (c) cancellation, status changes and expiry, (d) electronic payment, notifications and refunds.

| | |
|---|---|
| Objective | Buy, pay, cancel and fulfil with no inconsistency possible |
| Scope | Quote, orders, invoices, coupon management (PG-A07), admin orders (PG-A05), gateway simulator, webhook, expiry job, order e-mails; pages PG-S05, PG-S06 |
| Dependencies | 05, 06 |
| Deliverables | Complete purchase and fulfilment |
| Acceptance | AC-CHK-01–06, AC-ORD-01–07, AC-PAY-01–10, AC-PRC-02–06, AC-INV-03, AC-INV-05, AC-INV-06, AC-USR-06, AC-NFR-06, AC-NFR-13 |
| Tests | Every transaction T1–T8; all concurrency tests 20× ; T-ORD-01–03, T-PAY-01–03; E2E-01–03, E2E-05, E2E-06 |
| Security checks | SEC-07–14 |
| Review gate | Independent review of transaction code against the transaction strategy |

## Stage 08 — Administration, dashboard, notifications, settings

| | |
|---|---|
| Objective | The rest of the admin (revenue figures follow DEC-049 and DEC-056) |
| Scope | Dashboard and chart (PG-A01), customers and deactivation (PG-A06), settings and activity log (PG-A08), notification switches |
| Dependencies | 07 |
| Deliverables | All 16 page groups working |
| Acceptance | AC-DSH-01–08, AC-USR-04, AC-USR-07, AC-NTF-01, AC-LOG-01, AC-SET-01–03 |
| Tests | Dashboard figures against a known data set; E2E-07 |
| Security checks | SEC-05, SEC-06 complete |
| Review gate | — |

## Stage 09 — Integration, hardening, implementation closure

Closes Phase 04. It is **not** the independent final review, which is Phase 05.

| | |
|---|---|
| Objective | Meet the quality targets and leave nothing half done |
| Scope | Full E2E suite; accessibility and responsive passes; performance measurement and fixes; security checklist; log review; README and developer documentation. No new features |
| Dependencies | 01–08 |
| Deliverables | Measured results report with limitations; known-issues list |
| Acceptance | AC-NFR-01, 03, 05, 07, 08, 09, 11, 14, 15, 16, 17. AC-NFR-18 is prepared (demo seed and reset) but deployment is Phase 06 |
| Tests | Everything; E2E-08, E2E-09 |
| Security checks | SEC-17–19, SEC-21–23 |
| Review gate | Owner approves closing Phase 04 |

**Closed 2026-12-19** at final application revision `e4de718` ([closure](../reports/STAGE_09_CLOSURE_REPORT.md)).
