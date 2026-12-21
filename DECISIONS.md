# Decisions

## Approved

Recorded 2026-12-10 from the owner's Phase 01 requirements.

| ID | Decision |
|---|---|
| DEC-001 | The scope is reset to a compact portfolio application. This **supersedes the earlier enterprise-oriented scope**. Details of that earlier scope are not recorded in this repository. |
| DEC-002 | Product: single vendor, single store, single warehouse; Customer Storefront and Admin Dashboard sharing one API and one database. Deferred features are listed in [OUT_OF_SCOPE.md](docs/product/OUT_OF_SCOPE.md). |
| DEC-003 | Built from scratch in `C:\Dev\e-ecommerc`. No code, credentials, configuration, or assets are copied from the legacy e-commerce repository. |
| DEC-004 | Two application roles only: Admin and Customer. |
| DEC-005 | Payments are Cash on Delivery and sandbox electronic payment only. |
| DEC-006 | ILS base currency; English, Arabic, Hebrew; RTL and LTR; WCAG 2.2 AA target. |
| DEC-007 | Technology stack selection is postponed; it is not part of Phase 01. *(Ended by DEC-028.)* |
| DEC-008 | Design tooling, isolated to this project: Anthropic Frontend Design 1.1.1 (local scope, `.claude/settings.local.json`) and Microsoft Playwright MCP 0.0.86 (project scope, `.mcp.json`; headless, isolated browser profile; outputs in `.playwright-output/`). UI/UX Pro Max is deferred until the initial visual concepts have been evaluated. |
| DEC-009 | Revised design workflow: (1) design skills setup; (2) three visual concepts; (3) owner visual review and selection; (4) final design system; (5) full design of all 16 approved page groups; (6) responsive, accessibility, localization, and visual QA. The three concepts must differ meaningfully in typography, composition, visual hierarchy, layout, component styling, and overall identity, not merely in color. |
| DEC-010 | (OQ-01) Simple order and payment lifecycle as in BR-ORD-01, BR-ORD-02, and BR-PAY-01, **including a Delivery Failed order status**. Delivery Failed does not introduce returns management. |
| DEC-011 | (OQ-03) Prices are tax-inclusive, with one rate; 18% is an editable demonstration value (BR-PRC-06). |
| DEC-012 | (OQ-04) One flat delivery fee with an optional free-delivery threshold (BR-CHK-03). |
| DEC-013 | (OQ-08) Catalog content: English required; Arabic and Hebrew optional with English fallback (BR-L10N-01). |
| DEC-014 | (OQ-10) The proposed dashboard metric definitions are approved (BR-DSH-01, BR-DSH-02). |
| DEC-015 | (OQ-11) The invoice is a printable demonstration document without legal tax validity (BR-PRC-07). |
| DEC-016 | (OQ-14) At most two variant options per product (BR-CAT-03). |
| DEC-017 | (OQ-15) English is the default language; the user's language choice persists (BR-L10N-01). |
| DEC-018 | Payment **attempt** outcomes are recorded separately from the **order** payment status (BR-PAY-01, BR-PAY-08). |
| DEC-019 | A duplicate successful payment must never change or corrupt an order's original Paid status (BR-PAY-06). |
| DEC-020 | Zero-total orders have explicit acceptance criteria (AC-PRC-06). |
| DEC-021 | Customer deactivation is enforced against sessions that already exist, not only at the next login (BR-USR-05, AC-USR-07). |
| DEC-022 | Responsive coverage is verified at eight viewport widths: 320, 390, 430, 768, 1024, 1440, 1920, and 3840 px (AC-NFR-08). |

| DEC-023 | Phase 02A explores three concepts (Editorial Luxury, Modern Digital Commerce, Bold Contemporary) with four representative screens each. The owner selects the winner. |
| DEC-024 | Phase 02B: Concept B (Modern Digital Commerce) is the preferred **starting point**, not an approved design. It is refined, mobile first, for the same four screens in `docs/design/concepts/concept-b-refined/`; Concepts A, B, and C stay unchanged. The refined design needs the owner's visual approval. |
| DEC-025 | UI/UX Pro Max v2.15.0 (commit `a38d04c3d5c298c851dbe5e6ee1965ee3de42cb5`, MIT) is installed in this project only, at `.claude/skills/ui-ux-pro-max/`. Project requirements take precedence over its advice. This ends the deferral in DEC-008. |
| DEC-026 | On 2026-12-10 the owner approved **"Concept B Refined — Premium Modern Commerce"** as the final visual direction. This closes Phase 02B. No further visual exploration or alternative identities; the refined concept in `docs/design/concepts/concept-b-refined/` is preserved as the visual reference. |
| DEC-027 | On 2026-12-10 the owner approved the final Phase 02C design: the design system, all 16 page groups, the responsive interactive prototype, and its verification. **Phase 02 is closed** ([closure report](docs/reports/PHASE_02C_CLOSURE_REPORT.md)). Known limitations stand: Chromium only, no WCAG 2.2 AA certification, native-language review pending, no real devices. |

## Approved Architecture Decisions

Approved by the owner on 2026-12-10 at the start of Phase 03. In each case the owner chose option B.

| ID | Architecture ID | Decision |
|---|---|---|
| DEC-028 | ARCH-001 | **Technology stack:** Angular 21, TypeScript, ASP.NET Core 10 Web API, C#, Entity Framework Core 10, Microsoft SQL Server, ~~PrimeNG with the custom design system~~ (**superseded by DEC-040**), ngx-translate, OpenAPI, xUnit, Vitest, Playwright, Git and GitHub. No silent upgrade to another major version. ([ADR-001](docs/architecture/adr/ADR-001-technology-stack.md)) |
| DEC-029 | ARCH-002 | **Pragmatic Clean Architecture:** one Angular application (storefront and admin), one ASP.NET Core backend, one SQL Server database, one repository; API, Application, Domain and Infrastructure separated; feature-oriented folders; no unnecessary abstractions. ([ADR-002](docs/architecture/adr/ADR-002-pragmatic-clean-architecture.md)) |
| DEC-030 | ARCH-003 | **Professional relational database:** explicit relationships, referential integrity, constraints, transactions, optimistic concurrency where appropriate, order snapshots, translation tables for catalog content, EF Core migrations. ([ADR-003](docs/architecture/adr/ADR-003-sql-server-relational-database.md)) |
| DEC-031 | ARCH-004 | **Professional security:** ASP.NET Core Identity; JWT access tokens held in memory; rotating refresh tokens in HttpOnly Secure cookies; server-side authorization and ownership; session revocation; secure recovery; rate limiting; secure uploads; audit logging; payment security; OWASP alignment. Only Admin and Customer. **One shared sign-in page**, with roles validated by the server. ([ADR-004](docs/architecture/adr/ADR-004-authentication-and-security.md)) |

## Approved Business Rule Resolutions

Approved by the owner on 2026-12-10, resolving the remaining open questions.

| ID | Question | Decision |
|---|---|---|
| DEC-032 | OQ-02 | **Inventory:** adding to a cart reserves nothing. Stock is deducted atomically when an order is placed. Pending electronic orders expire after 30 minutes. Stock is restored exactly once when an eligible unpaid order expires or is cancelled. No overselling or double restoration; concurrent checkout, cancellation, expiry and payment confirmation must be safe. |
| DEC-033 | OQ-05 | **Coupons:** one per order; percentage or fixed; active flag and validity period; optional minimum subtotal and total usage limit; no per-customer limit; validated on the server; redeemed and released atomically with the order lifecycle; totals never negative; the limit holds under concurrency. |
| DEC-034 | OQ-06 | **Payment gateway:** an internal simulator. No real payments, merchant account or card data. Supports success, failure, delayed, duplicate and timeout; notifications are authenticated; processing is idempotent; attempts are kept apart from the order payment status. |
| DEC-035 | OQ-07 | **Notifications:** development/test e-mail delivery for order events and password recovery. Local only by default; no real or paid e-mail service; no credentials in source control. |
| DEC-036 | OQ-09 | **Refunds:** Refund Required is supported; an administrator records a simulated refund with an audit trail. No returns system. Late and duplicate successful payments must not corrupt valid payment states. |
| DEC-037 | OQ-12 | **Demo accounts:** the first administrator is provisioned from external configuration; no default passwords; a reset and isolation policy is defined for a future public demo. Nothing is deployed now. |
| DEC-038 | OQ-13 | **Quality targets:** define practical, measurable targets with environment, dataset, method and limitations. The numbers are proposed engineering acceptance criteria, not measurements. ([targets](docs/testing/QUALITY_GATES.md)) |
| DEC-039 | OQ-16 | **Delivery Failed:** stock is not restored automatically; unpaid payments are voided; collected payments become Refund Required; the coupon use stays counted; restocking needs an explicit adjustment; the transition and its reason are recorded. |

## Phase 03 Closure and Architecture Amendment

Approved by the owner on 2026-12-11. **Phase 03 is closed** ([closure report](docs/reports/PHASE_03_CLOSURE_REPORT.md)).

| ID | Decision |
|---|---|
| DEC-040 | **PrimeNG is rejected and prohibited** (`primeng`, `primeicons`, `@primeng/themes`, `@primeuix/themes`, PrimeFlex and any PrimeNG-specific code or styles). The UI foundation is Bootstrap 5.3.x, ng-bootstrap, Bootstrap Icons, custom SCSS, CSS custom properties and our own Angular components. No Bootstrap JavaScript bundle, no jQuery; no Angular Material, Tailwind, Angular CDK, NgRx or other UI framework without a demonstrated need and owner approval. The visual identity stays the approved design; Bootstrap does not define it. **Supersedes the PrimeNG part of DEC-028 and the original wording of PTD-05.** ([ADR-010](docs/architecture/adr/ADR-010-ui-foundation-bootstrap.md)) |
| DEC-041 | ARCH-001 (as amended by DEC-040), ARCH-002, ARCH-003, ARCH-004, all business-rule resolutions and the completed Phase 03 architecture are approved. |
| DEC-042 | (PTD-01) A payment confirmed after the 30-minute deadline is a late payment requiring a refund. It never reopens an expired or cancelled order. |
| DEC-043 | (PTD-02) Guest carts may be kept in browser storage. No authentication tokens, sensitive personal data or authoritative prices there. The server validates all cart data. |
| DEC-044 | (PTD-03) Password reset uses ASP.NET Core Identity's token mechanism: purpose-bound, expiring, unusable after a successful reset. Replay prevention is verified in Stage 02. |
| DEC-045 | (PTD-04) Sessions: customers 30 days absolute, 7 days idle; administrators 24 hours absolute, 8 hours idle. Refresh tokens rotate and can be revoked. |
| DEC-046 | (PTD-05, revised) UI dependencies are Bootstrap 5.3.x, a compatible ng-bootstrap, Bootstrap Icons and custom SCSS; verified open-source packages only. See DEC-040. |
| DEC-047 | (PTD-06) Administrator accounts cannot make customer purchases. |
| DEC-048 | (PTD-07) A delivery failure does not invalidate the invoice and sends no e-mail. Inventory and payment recovery rules (DEC-039) are unchanged. |
| DEC-049 | (PTD-08, amended) **Revenue is attributed to the date the payment was successfully collected**, not the order date. Order counts use the order creation date. Electronic revenue uses the successful collection time; Cash on Delivery uses the recorded collection time. Days are Asia/Jerusalem days. Gross collected revenue, refunds and net revenue are shown separately; refunded amounts are excluded from net revenue; duplicate or unapplied payments never count; zero-total orders create no revenue. No accounting system. Replaces the sales definition of DEC-014 (order counts, customer counts, recent orders and best sellers are unchanged). |
| DEC-050 | (PTD-09) The numbers in [QUALITY_GATES.md](docs/testing/QUALITY_GATES.md) are approved as initial engineering acceptance criteria. They are targets, not measurements. |
| DEC-051 | (PTD-10) The sandbox payment screen gets development-only simulation controls (success, failure, delay, duplicate notification, interrupted response) in Stage 07. Unrestricted simulation controls are never exposed in production. |
| DEC-052 | Stage 01 is authorised, including installing project-local dependencies and initialising a local Git repository. No remote, push or publishing. |
| DEC-053 | The API is **controller-based** (replaces the minimal-API endpoint style described in the Phase 03 documents). |

## Stage 01 Implementation Notes

Routine choices made while building the foundation, recorded for review. They are not owner decisions and can be changed.

- `UNIQUE` constraints from the schema reference are unique indexes with the same names ([why](docs/database/MIGRATION_STRATEGY.md#implemented-so-far)).
- Tests run on Microsoft.Testing.Platform (xunit.v3).
- With no saved choice, the theme follows the operating system.
- All translation files of the chosen language load at start-up.

## Stage 01 and 02 Closure

Approved by the owner on 2026-12-11 after reviewing the [project audit](docs/reports/audit/FULL_PROJECT_AUDIT_REPORT.md).

| ID | Decision |
|---|---|
| DEC-054 | (Gate G04) **Licences accepted:** BlueOak-1.0.0, CC0-1.0, MIT-0, 0BSD, Python-2.0, CC-BY-3.0 and 4.0, and Microsoft's terms for `Microsoft.Data.SqlClient.SNI.runtime` and `Microsoft.Identity.Client.NativeInterop`. Their obligations are **not** waived, and no other commercial package is authorised. Obligations are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Verification found that NativeInterop may not be redistributed, so it is kept out of the build output. |
| DEC-055 | (Gate G16) **Temporary security exception [SE-001](docs/security/SECURITY_EXCEPTIONS.md)** for the high-severity `tar` advisories in development tooling. The vulnerability is **not fixed**. Reviewed at every stage closure and before deployment; it **expires before any public deployment**, which is not permitted while it is open unless the owner approves a newly assessed release decision. No forced upgrade. | **[State superseded: mitigated by overrides in DEC-107 and accepted in DEC-109; the text above is the 2026-12-11 decision.]**
| DEC-056 | (PTD-11) **A refund is attributed to the business day on which it is recorded** (Asia/Jerusalem days). Order creation date, collection date and refund recording date stay distinct, as do gross collected revenue, recorded refunds and net revenue. Historical transaction data is preserved. Completes DEC-049. Reporting is built in Stage 08, not before. |
| DEC-057 | **Password hashing is not weakened** (PBKDF2-HMAC-SHA512, 210,000 iterations) to improve a benchmark. The sign-in target stays p95 ≤ 800 ms and is recorded as **not consistently met** ([PF-001](docs/reports/PERFORMANCE_FINDINGS.md)). Measured again on the deployment environment before public release. |
| DEC-058 | **Blocking time** is investigated and measured again with only small, safe corrections. If the target is still unmet it stays an open finding ([PF-002](docs/reports/PERFORMANCE_FINDINGS.md)). Verification is mandatory before public deployment. |
| DEC-059 | The owner authorised closing **Stage 01** and **Stage 02** when their mandatory requirements are met. Both were closed on 2026-12-11 ([Stage 01](docs/reports/STAGE_01_CLOSURE_REPORT.md), [Stage 02](docs/reports/STAGE_02_CLOSURE_REPORT.md)). Stage 03 is planned but not authorised to start. |

## Stage 03

| ID | Decision |
|---|---|
| DEC-060 | The owner authorised **Stage 03** (2026-12-11) and approved **progressive navigation** (plan option A): a navigation link appears only when its page is implemented. No broken, disabled or placeholder links, and no controls that only look like catalog, cart or search. The complete approved navigation may be shown in the development-only component gallery. Closing Stage 03 needs the owner's visual approval. |
| DEC-061 | **Stage 03 final corrections** (2026-12-12). The owner asked for the problems found in the manual review to be fixed, with routine technical decisions made without further approval, and without closing Stage 03. Decisions made under that instruction: a language that cannot be loaded is never shown as keys (retry, then English or the previous language, then a short message written in code as the one exception to "no text in code"); messages raised while a dialog is open are drawn inside it; the account pages preload their picture. [Report](docs/reports/STAGE_03_FINAL_CORRECTIONS_REPORT.md). |
| DEC-062 | **Stage 03 owner acceptance of two findings** (2026-12-12). VR-005 (autofill): no further investigation; the corrections are kept and the investigation is closed as accepted. VR-004 (loading performance): accepted for Stage 03, no further optimisation; the performance findings are kept for verification at deployment. The owner also authorised stopping and restarting this project's verified development servers, final verification and preparation of closure. **Stage 03 itself is not closed by this decision.** |
| DEC-063 | **Stage 03 is closed** (2026-12-12). The owner accepted the implementation, the visual results, the corrections and the final verification of `6858b23` (584 tests passed, none failed or skipped). SE-001, PF-001 to PF-003, the accessibility limitations and the deferred release requirements stay open. The owner accepts in principle three dependency categories for Stage 04 (image processing, backend and frontend coverage tools); **installation is not yet approved**, and Stage 04 implementation has not been authorised. |
| DEC-064 | The owner authorised **Stage 04, catalog management** (2026-12-12), steps 0 to 12 of the [plan](docs/implementation/STAGE_04_PLAN.md), and approved these installations: `SkiaSharp` and `SkiaSharp.NativeAssets.Linux.NoDependencies` 4.159.0, `coverlet.MTP` 10.1.1, `@vitest/coverage-v8` 4.1.12, and `Microsoft.Extensions.DependencyInjection.Abstractions` 10.0.16 only if compatibility requires it. The bundled third-party licences in the [dependency review](docs/implementation/STAGE_04_DEPENDENCY_REVIEW.md) are accepted, subject to confirming what redistribution requires and updating `THIRD_PARTY_NOTICES.md`. No other dependency without approval. Closing Stage 04 needs the owner's approval; Stage 05 is not authorised. |
| DEC-065 | **Product options are frozen once a variant exists** (2026-12-12): no option is added or removed afterwards. Option values may be added and renamed, and removed while no variant uses them. Variant identity and SKU integrity are preserved. |
| DEC-066 | **Read-only additions to API responses** (2026-12-12): a picture for each category, the variant count and SKU information in the administration product list, and product counts per status. No database change. |
| DEC-067 | **Translation loading stays as built** (2026-12-12): all translation files of the active language load at start-up, which is the behaviour made reliable in Stage 03. The localization document is corrected to match. |
| DEC-068 | **Demo catalog in `ECommerce_Dev`** (2026-12-12): an additive, idempotent seed may run there only when the catalog is empty. Existing data is never deleted or reset. |
| DEC-069 | **Larger demo catalog** (2026-12-12): the owner asked for about 150 products in `ECommerce_Dev`, added beside the existing data by an explicit, repeatable command. `seed-demo` keeps its behaviour. |
| DEC-070 | **Responsive picture sizes** (2026-12-14): the owner's instruction to resume Stage 04 asked for them, with existing dependencies and no schema change unless needed, and without replacing stored pictures without approval. Built as narrower copies (320, 480, 800) made from the stored 1600 px picture on request. Changes the "no thumbnails" choice of the Stage 04 plan. |
| DEC-071 | **A request limit of its own for pictures** (2026-12-14, owner approved): `GET /media/*` is limited to 1,200 a minute per address and counted apart. No other limit changes. |
| DEC-072 | **Picture corrections applied and Stage 04 closed** (2026-12-14): the owner approved applying the rehearsed repair to `ECommerce_Dev`, keeping the backup and the rollback, and closing Stage 04 if the required gates stayed green; they did ([closure](docs/reports/STAGE_04_CLOSURE_REPORT.md)). Stage 05 is prepared, not authorised for implementation. |
| DEC-073 | **Stage 05 authorised** (2026-12-14): inventory management as [planned](docs/implementation/STAGE_05_PLAN.md). A stock adjustment takes a signed change, never a replacement total. No migration without approval. The stage is not closed without the owner's approval. |
| DEC-074 | **Stage 05 closed, with one correction** (2026-12-14): the same `clientRequestId` with the same adjustment returns the original movement; with different data the request is rejected explicitly (`422 idempotency_key_reused`, the code the contract already had). The stage was closed after the focused tests passed ([closure](docs/reports/STAGE_05_CLOSURE_REPORT.md)). Stage 06 is prepared, not authorised for implementation. |
| DEC-075 | **Stage 06 authorised** (2026-12-14): accounts and shopping cart as [planned](docs/implementation/STAGE_06_PLAN.md). No checkout button in the cart until Stage 07 implements checkout. The `mergeKey` contract stays: the same merge again changes nothing, and no migration is added to change that. No migration, destructive operation, architectural or scope change without approval. The stage is not closed without the owner's approval. |
| DEC-076 | **Stage 06 closed** (2026-12-14): the owner approved closure at revision `a0d0216`, 814 tests passed, 0 failed, 0 skipped. The documented limits stay open and non-blocking: one remembered merge key, SE-001, unmeasured response times, deferred verification, and the unverified product-options `[null]` observation ([closure](docs/reports/STAGE_06_CLOSURE_REPORT.md)). Stage 07 is not authorised. |
| DEC-077 | **Manual review and pause** (2026-12-14): the owner reviewed the running application and created a customer account. The next task is to prepare and review Stage 07 (checkout, orders, coupons and payments). Stage 07 is not started, and preparing its plan does not authorise building it. |

## Stage 06 Implementation Notes

Routine choices, recorded for review. They are not owner decisions and can be changed.

- The first address is the default. Deleting the default makes the oldest remaining one the default, so a customer with addresses always has exactly one. `isDefault: false` leaves the choice as it is.
- An 11th address is `validation_failed` on `addresses`.
- A server cart holds at most 50 lines, like a guest's. A merge reports lines beyond that as removed.
- A stored quantity is not lowered when stock drops: the line is flagged and `canCheckout` is false (AC-CART-05). Unavailable lines are left out of the subtotal. A changed price does not block; setting the quantity accepts it.
- A product never published shows nothing in a preview, and adding it is a 404; one taken off sale is `cart_item_unavailable`.
- No delivery fee for an empty cart or at the free threshold.
- A merge never exceeds the stock; an unavailable guest line is reported as removed, and a line the account already had stays.
- The profile, password and address forms are tabs of the profile page (PG-S07).

## Stage 05 Implementation Notes

Routine choices, recorded for review. They are not owner decisions and can be changed.

- The inventory contract gained two fields, `imageUrl` on a row and `counts` on the page, which the approved page design shows.
- "Low stock" includes out of stock (BR-INV-06).
- "The same adjustment" is the same variant, change and reason, compared after trimming (DEC-074).
- One adjustment changes at most 1,000,000 units.
- The conditional stock update is inside the inventory service until Stage 07 needs `IStockWriter`.

## Stage 04 Implementation Notes

Routine choices made while building the catalog, recorded for review. They are not owner decisions and can be changed.

- Catalog writes that pick a unique address or check a shared name take one transaction-scoped lock (`sp_getapplock`) instead of serializable isolation, which deadlocked.
- `seed-demo` needs no account and records its changes as made by the system.
- Publishing again counts as newest.
- The browser tests let through Angular's picture-size warning for uploaded pictures (PF-004).

## Awaiting Owner Confirmation

Nothing is waiting. The table is kept as the record of what was pending before DEC-054 to DEC-058.

| Item | Proposed resolution | State |
|---|---|---|
| Gate G04 (licences) | Accept the documented free transitive licences ([list](docs/reports/STAGE_01_SECURITY_REPORT.md)), subject to their redistribution and attribution requirements. | Approved: DEC-054 |
| Gate G16 (`tar`, high severity, via Angular CLI, development only) | A **time-limited security exception**: the vulnerability is **not resolved**. Recheck whenever Angular dependencies are updated, and before any deployment, where the exception ends. No incompatible version is forced. Last checked 2026-12-11: still present. | Approved: DEC-055 |
| PTD-11 | Attribute refunds to the date they are actually recorded; historical gross revenue is never rewritten (full wording below). | Approved: DEC-056 |
| Sign-in speed (raised by the [audit](docs/reports/audit/PERFORMANCE_AUDIT_REPORT.md)) | None yet. p95 with ten concurrent sign-ins measured 794 to 1020 ms against 800 ms. The audit recommends keeping the password hashing cost and measuring again on the deployment machine. | Decided: DEC-057 |

## Stage 02 Implementation Notes

Routine choices made while building authentication, recorded for review. They are not owner decisions and can be changed.

- The sign-in, registration and recovery pages were built to the final design now, instead of plain forms first (the roadmap's earlier note).
- There is no "sign out everywhere" button: the API contract does not define one. A password reset ends every session, and a password change ends the others.
- Address-book endpoints (`/me/addresses`) are left for the stage that needs them. There is no profile editing screen yet.
- The common-password list is 1,000 entries of 8 or more characters from SecLists (MIT).
- `Microsoft.Bcl.Cryptography` is pinned to 10.0.16, because the version pulled in transitively has a high-severity advisory.
- `ECommerce_Dev` keeps its `Arabic_CI_AS` collation; it suits the account data ([check](docs/reports/STAGE_02_REPORT.md)).

## Approved Design Decisions

Approved by the owner before Phase 02A; recorded 2026-12-10. Only the names below were supplied; no further definition is recorded.

| ID | Decision |
|---|---|
| DESIGN-001 | Modern Commerce |
| DESIGN-002 | Modern Dual Layout |
| DESIGN-003 | Customized Professional Design System |
| DESIGN-004 | Premium Professional Page Design |
| DESIGN-005 | Professional Adaptive Design |

The Phase 02A concepts (Editorial Luxury, Modern Digital Commerce, Bold Contemporary) are exploration directions. Concept B was the starting point (DEC-024); its refinement is the **approved visual direction** (DEC-026). The design system and page designs built on it in Phase 02C (`docs/design/final/`) are approved (DEC-027).

## Open Questions

None. All were resolved (see below).

## Proposed Technical Decisions (Awaiting Owner Review)

PTD-01 to PTD-10 were decided on 2026-12-11 (DEC-042 to DEC-051). PTD-05 was replaced by DEC-040/DEC-046. PTD-11 was approved as DEC-056; its wording is kept below. **No proposal is waiting.**

| ID | Proposal | Effect if rejected |
|---|---|---|
| PTD-11 (approved, DEC-056) | **Refund-date reporting convention** (needed by DEC-049): a refund reduces net revenue on the day it is **recorded**, not on the day of the original payment, so figures for past days never change. Only refunds of charges that were counted as revenue are subtracted (refunds of late or duplicate charges are not). Money that is owed back but not yet recorded as refunded stays in net revenue and is shown by the existing "refunds owed" count. Net revenue for a day can therefore be negative. | Attribute refunds to the original collection date (past figures change), or subtract amounts as soon as a refund is owed. |

## Resolved Questions

| Question | Decision |
|---|---|
| OQ-01 | DEC-010 |
| OQ-03 | DEC-011 |
| OQ-04 | DEC-012 |
| OQ-08 | DEC-013 |
| OQ-10 | DEC-014 |
| OQ-11 | DEC-015 |
| OQ-14 | DEC-016 |
| OQ-15 | DEC-017 |
| OQ-02 | DEC-032 |
| OQ-05 | DEC-033 |
| OQ-06 | DEC-034 |
| OQ-07 | DEC-035 |
| OQ-09 | DEC-036 |
| OQ-12 | DEC-037 |
| OQ-13 | DEC-038 |
| OQ-16 | DEC-039 |

## Stage 07 (2026-12-18)

| Id | Decision |
|---|---|
| DEC-078 | **Stage 07 authorised and built** (owner, 2026-12-18): checkout, orders, coupons and sandbox payments. Owner choices: (1) Admin Orders and Admin Coupons screens are in Stage 07; (2) local development e-mail as `.eml` files only; (3) the sandbox gateway signing secret is random, kept in .NET user secrets, and never printed or committed. |
| DEC-079 | **Server is authoritative.** The client sends only an address, a method, a coupon code, an `Idempotency-Key` and the total it saw; the server prices everything, and a different total answers `409 total_changed` with the new quote. |
| DEC-080 | **Lock order** user, cart, order, stock (ascending variant id), coupon; the order lock is always taken on the primary key (found by test, D7-01). |
| DEC-081 | **Sandbox payments** go through a signed webhook (HMAC-SHA256, 300 s window, event and transaction uniqueness, amount and currency checked). A late or duplicate success never reopens or changes an order; it is flagged for refund and an administrator records a simulated refund once. The simulator exists only when `Payments:SimulatorEnabled` is true (development and tests). |
| DEC-082 | **E-mail** is `.eml` files through the existing development sender, queued with the order change, once per order and event, never in Production; no SMTP or provider until the owner decides. |
| DEC-083 | Smaller choices: coupon start and expiry are whole UTC days; on a phone Categories and Coupons sit in the More menu; `ApiError` carries the problem body; the conditional stock update is behind `IStockWriter` and coupon counting behind `ICouponWriter`. Stage 07 is **implemented and awaiting the owner's review; not closed**. |
| DEC-084 | **Stage 07 closed** after an independent read-only code review (no Blocking, High or Medium finding). Three Low findings fixed: the simulator cannot be enabled in Production (startup validation), `.eml` `To:` line breaks removed, a misleading pay-page comment corrected. Stage 08 is not started; nothing pushed or deployed. |

## Stage 08 (2026-12-19)

| Id | Decision |
|---|---|
| DEC-085 | **Stage 08 authorised and built** (owner, 2026-12-19) on the approved plan. Owner choices: D1 dashboard totals are all-time and the chart follows the 7 or 30 day choice; D2 daily order counts exclude Cancelled and PendingPayment; D3 the activity log is a plain paginated list of Admin and System actions; D4 notifications are only the four e-mail switches (no table, no migration); D5 customer detail has the order count and the latest ten orders; D6 five best sellers, ten low-stock rows, ten recent orders; D7 dashboard p95 under 500 ms; D8 Admin accounts cannot be deactivated through the customer routes. No new package, no migration. |
| DEC-086 | **Reporting.** Revenue by `PaidAtUtc`, refunds by the day recorded and only for charges counted as revenue, net = gross − refunds (may be negative), zero-total orders add nothing. Reporting days are Asia/Jerusalem days converted to UTC half-open ranges before SQL runs. No caching. |
| DEC-087 | **Customer deactivation** is one transaction under the user lock: `IsActive` false, time recorded, security stamp renewed, all sessions revoked (reason `Deactivated`); idempotent and audited with the customer id only. An Admin id answers 404. |
| DEC-088 | **Settings** are replaced as a whole document with a `rowVersion`; changes affect new orders only; the audit entry lists the changed fields. The chart is drawn left to right in every language. |
| DEC-089 | Stage 08 is **implemented and awaiting owner review**. PF-005 (dashboard summary p95 above 500 ms with ten simultaneous requests) is recorded, not fixed: both remedies (an index migration, a short cache) need the owner. |

| DEC-090 | **Stage 08 closed** after an independent read-only code review (no Blocking, High or Medium finding). One Low finding fixed (the activity log now disposes each parsed `JsonDocument`). The owner accepted PF-005 as non-blocking: no cache, no index, no migration; re-measure in the deployment environment. Stage 09 not started; nothing pushed or deployed. |

| DEC-091 | **Stage 09 plan approved and execution authorized** (2026-12-19). Freeze rule: a small cleanup and fix round first, then one frozen application revision **R = `a5e2883`**; all final verification against R; if R changes, rerun only what is affected and record it |
| DEC-092 | **PF-003 accepted as a documented portfolio limitation** (owner, 2026-12-19): the roughly 4 s LCP stays recorded as an **unmet** 2.5 s target, not waived. No server-side rendering, hydration or architecture redesign. Server-side rendering remains a possible later decision |
| DEC-093 | **SE-001 accepted for portfolio implementation closure** (owner, 2026-12-19): development tooling only, not shipped, no compatible Angular 21 fix. **No upgrade to Angular 22.** Public deployment keeps a separate requirement to reassess it. Same-major Angular patches (21.2.28, CLI 21.2.34) were evaluated and **not applied**: they change none of the findings. The Stage 09 `semver` moderate finding (build-time) is handled under the same entry; the earlier claim "`npm audit --omit=dev` is 0" is withdrawn |
| DEC-094 | **Repository decisions:** MIT licence, "Copyright (c) 2026 Mosab Najeeb"; `.mcp.json` untracked and ignored (local tooling, no secrets); two stray frontend files removed; **no history rewrite** (full 104-commit scan found no secret; a rewrite needs a real secret and the owner's approval); no demo-administrator credential is ever committed |
| DEC-095 | **Cross-browser and coverage:** Firefox and WebKit are smoke-tested with the existing Playwright browsers only; WebKit session flows cannot be verified over plain `http://localhost` (it refuses a `Secure` cookie), so DV-05 stays partly open. .NET coverage uses the existing `coverlet.MTP`; no package added; no test written to raise a percentage. DV-03 floors are met |
| DEC-096 | **Defects found and fixed in Stage 09:** D9-01 (a `[null]` entry in the administrator options request answered 500) and D9-02 (a four-digit sales total made the administration overview overflow at 320 px with 200 % text). Test-harness fixes: cross-browser cancelled-request wording, and the reconciliation hook (silent since Stage 08) |
| DEC-097 | **Manual and deferred items** (real devices, native Arabic and Hebrew review, real screen reader, WebKit over trusted HTTPS) do not block Stage 09 and are documented as before-public-deployment items. Closure rule: a stage may close with such items remaining if they are not implementation correctness or security blockers, are documented, and no document claims deployment readiness |
| DEC-098 | **Stage 09 was implemented and awaiting owner review (closed later by DEC-103).** Four separate verdicts: implementation complete (with documented unmet targets PF-002, PF-003, PF-005); portfolio ready; public GitHub ready after three owner decisions (author identity in history, repository settings, demo-administrator policy); **public deployment not ready** ([readiness](docs/reports/STAGE_09_PORTFOLIO_READINESS.md)) |
| DEC-099 | **PF-002 is accepted as a portfolio limitation (closure round, 2026-12-19), after investigation.** The Stage 04 build, alternated with the Stage 09 build on the same machine, API and data, measures 292 to 446 ms (list) and 343 to 419 ms (home) today, not the recorded 136 to 158; the real increase is about +110 and +150 ms, in the shared framework chunk, with no single cause and no safe small fix. No SSR, no caching, no refactoring. The 300 ms target stays in the record; re-measure on the real host before any public deployment |
| DEC-100 | **Git identity: no history rewrite.** Existing commits keep their author metadata; a GitHub no-reply address may be used for future commits and public GitHub work; a privacy rewrite only on the owner's later explicit request |
| DEC-101 | **GitHub readiness defaults (to apply after the first push, nothing pushed):** secret scanning ON, Dependabot alerts ON, Dependabot security updates ON; repository name and description left for the final GitHub review; no demo-administrator password committed; no hosted demo required for implementation closure |
| DEC-102 | **Browser findings of the closure round:** the Firefox payment-retry test (T9-01) is an intermittent browser-to-development-proxy flake, non-blocking (requests never reach the API in failing runs); WebKit is classified as a local environment limitation (the `Secure` cookie was not weakened) except for one real WebKit-only application defect, D9-04 (payment-method legend 757 px wide at 320 px), fixed in `e4de718`, which became the final application revision R2; the picture-size assertion was a test assumption (Safari's profile is double density) and was corrected |
| DEC-103 | **Stage 09 is officially CLOSED (2026-12-19) and the implementation roadmap (Stages 01 to 09) is complete.** Final application revision `e4de718`; latest documentation-only commit before closure `9818fef`. The owner accepts as documented, non-blocking limitations, exactly as recorded: PF-002 (blocking time not consistently met), PF-003 (LCP not met), PF-005 (dashboard concurrent-load target not met), the Firefox payment-polling flake (T9-01), the remaining local WebKit environment and timing limitations, deferred real-device testing, deferred native Arabic/Hebrew review, deferred real screen-reader testing, SE-001 as a development-tooling exception, and the open public-deployment prerequisites. Verdicts, kept separate: implementation complete **yes**; portfolio ready **yes**; public GitHub ready **yes**; public-deployment ready **NO** (these limitations block any claim of production readiness). Next step: the final GitHub repository review before the first push. Nothing pushed or deployed; history not rewritten. See the [closure report](docs/reports/STAGE_09_CLOSURE_REPORT.md) |
| DEC-104 | **Performance audit optimizations (2026-12-20, agent-authorized as low-risk, not owner-reviewed yet).** (1) The storefront product list no longer aggregates variants in SQL: plain variant rows, figures worked out in memory (SQL CPU -47 %, reads -91 % per list request); the list command budget is now 6. (2) A bounded 10-second public catalog output cache (anonymous GETs only), emptied by every successful administration, order or payment write; checkout never reads it. (3) The extra variant index was measured and rejected. No schema change, no new infrastructure. Open for the owner: dashboard caching, forwarded headers, price aggregate column, shared cache for several instances. See [performance audit](docs/performance/PERFORMANCE_AUDIT.md) |
| DEC-105 | **Performance audit round 2 and 3 (2026-12-20).** Owner approved (round 3 message): the 30 s private administrator dashboard cache (`DashboardSummaryCache`, per language, single flight, `Dashboard:CacheSeconds`, 0 = off), O1 and O2 (subject to independent review), all low-risk optimizations. Also added by the agent as low risk: a version number in the public catalog cache key (bumped before eviction on every write), trusted forwarded headers (`ForwardedHeaders:KnownProxies`/`KnownNetworks`, nothing trusted by default, one hop). Not approved and not done: pre-aggregated tables, Redis, schema changes, further infrastructure. Caches are process-local: with several instances, staleness is bounded by the TTL, not by invalidation. See [performance audit](docs/performance/PERFORMANCE_AUDIT.md) |
| DEC-106 | **Performance audit round 4 (2026-12-20).** Owner authorized a narrowly scoped index and migration if plan evidence showed benefit: migration `OrderListIndexes` replaces four existing `Orders` indexes with the same indexes carrying `Id DESC` (page read 259 to 2 logical reads); applied only to throwaway test databases, **not to `ECommerce_Dev`**. The customer order list reads the first line in its own query. Outbox delivery is **at least once** (lease starts at the claim, 5 minutes; a take counts as a try; results are written only under the lease), not exactly once. HTTP 499 only for cancellations. Test-database identity is proved from the database side (`PerfTestDatabase` property plus the API process's own SQL sessions). SSR was not adopted or experimented with. See [performance audit](docs/performance/PERFORMANCE_AUDIT.md) section 15 |
| DEC-107 | **Performance audit round 5 (2026-12-21).** Owner authorized applying `OrderListIndexes` to `ECommerce_Dev` (done after a verified COPY_ONLY backup; the migration was rewritten as `CREATE INDEX ... WITH (DROP_EXISTING = ON)`), compatible dependency fixes (`overrides` for tar, semver, css-what, minimatch, glob in `frontend/package.json`; npm audit 19 to 0; SE-001 resolved with the caveat in report 16.6) and an isolated prerender experiment (branch `exp/ssr-prerender`, NOT merged; recommendation in 16.5: do not adopt for the LCP target alone). Decided by the agent inside that authority: the exact order-list COUNT stays as is (no approximate totals, no schema change); a per-send outbox timeout was added; the outbox guarantee stays at-least-once. | Round 5 mandate | Open (owner review) |

| DEC-108 | **Performance audit round 6 (2026-12-21), engineering audit closed for the agent's part.** Agent-decided inside the standing authority: the outbox lease is configurable (`Email:OutboxLeaseSeconds`, clamped 30-3600 s in Production, 2-3600 s elsewhere) only so the per-send timeout can be tested; delivery stays **at least once**. SE-001 is recorded as **mitigated by overrides, compatibility risk accepted** (not "resolved"); the claim that the shipped bundle contains no npm package outside `dependencies` is withdrawn. The `measure-*` tools refuse to run without `PERF_CONFIRM_TARGET`. The 120-minute soak was restarted from zero and finished (7,208 s, 7.26 million requests, 0 5xx/401/429/timeouts, 224,185 conflict 409s explained by the load design but not verified by error code, reconciliation 33/33 on 242k orders). WebKit is classified ENVIRONMENT_LIMITED after a control experiment. Prerender assessed: not recommended for adoption; the branch stays unmerged. 500k orders not attempted. **Open for the owner (D1-D6 in report 17.13):** keep overrides, prerender, exact count versus indexed view or estimate, mobile LCP limitation, GitHub publication plan, live demo. Final tested application revision `57b09ed`. See [performance audit](docs/performance/PERFORMANCE_AUDIT.md) section 17 | Round 6 mandate | Open (owner review) |
| DEC-109 | **Engineering performance audit CLOSED (2026-12-21); owner approved six decisions.** D1: keep the npm `overrides` (tar, semver, css-what, minimatch, glob) with compatibility checks, CI verification and the maintenance rules of `docs/security/DEPENDENCY_OVERRIDES.md`; SE-001 is **mitigated, compatibility risk accepted, not remediated upstream**. D2: permanent prerender is rejected; branch `exp/ssr-prerender` (22de5e3) is preserved and not merged. D3: exact order counts are kept; the admin order-list limit under saturated load (p95 0.8-1.4 s against 500 ms on 200k+ orders) is an accepted, documented limitation, **not a pass**. D4: mobile LCP (3.7-4.5 s against 2.5 s) and TBT (200-550 ms) are accepted for portfolio purposes, **not marked as met**. D5: preparation of a public GitHub publication is approved, subject to the publication safety checks of `docs/handoff/PHASE_06_EXECUTION_PLAN.md`; nothing is pushed. D6: preparation of a Live Demo with synthetic data, simulated payments and no real e-mail is approved; nothing is deployed, and the demo-mode code change needs its own approval. Evidence gaps resolved in a short closure round (audit section 18): the 224,185 HTTP 409s are expected stock and cart-state business conflicts (`quantity_exceeds_stock`, `cart_item_unavailable`, `cart_empty`, `out_of_stock`; 6,929 conflicts classified by code in two reproductions, none outside those four); connection-pool use measured at 59-61 of 100 sessions at 60 users over 200 s; handle count bounded and released after load in the short term, **the long-run leak question stays INCONCLUSIVE and is not claimed as ruled out**. No unresolved material correctness or security defect; no mandatory requirement waived; **this is not a production-readiness claim**; public deployment of real commerce stays NOT READY. Final tested application revision `57b09ed` (unchanged application code). |
| DEC-110 | **Phase 06 Gate 1 complete (2026-12-21).** Owner chose Option A: the Git author name and e-mail stay public, the full history is kept, no commit is rewritten. Gitleaks 8.30.1 over all 150 commits and all branches: no leaks. Working-directory hits (3,489) are all in git-ignored files. Manual review of tracked configuration found no secret. Open items: branch publication choice, CI/security files, README (Gates 2-4). Nothing pushed, no remote. Report: `docs/handoff/PHASE_06_GATE_1_REPORT.md`. |
| DEC-111 | **Phase 06 Gate 2 complete (2026-12-21).** Owner decisions recorded: publish only `main` when publication is authorised; keep all experimental branches locally unmerged and undeleted; keep history and author identity; **stop adding `Claude-Session` links to new commits** (old commits unchanged); keep existing reports and evidence; keep the MIT licence. Delivered: portfolio README, 16 synthetic-data screenshots (`docs/screenshots/portfolio/`, script `e2e/tests/screenshots-portfolio.spec.ts`), architecture diagrams verified against the code (`docs/architecture/DIAGRAMS.md`, which also lists three differences from the design documents), `SECURITY.md`, `CONTRIBUTING.md`, `docs/README.md` (public vs internal documents), notices re-verified against the lock files. No application code changed; no performance test re-run; nothing pushed. |
| DEC-112 | **Phase 06 Gate 3 complete locally (2026-12-21).** GitHub Actions workflows for backend (Release build, 45 unit and 457 integration tests on a throw-away SQL Server container, migration checks), frontend (`npm ci`, `npm ls`, the approved-override check, `npm audit --audit-level=high`, lint, 249 tests, build), Gitleaks, a scheduled/tag/manual Playwright Chromium suite, an optional manual Firefox/WebKit smoke, and Dependabot. Least-privilege permissions, `pull_request` only, no secrets, four official actions pinned by SHA. Test infrastructure gained optional SQL authentication (`E2E_SQL_*`); default behaviour unchanged. Mermaid diagrams validated with mermaid-cli; Arabic screenshot duplicates fixed; clean-clone setup verified (user-secrets commands not run, to protect the maintainer's secrets store). **Nothing has run on GitHub; no CI success is claimed.** No remote, nothing pushed. Report: `docs/handoff/PHASE_06_GATE_3_REPORT.md`. |
| DEC-113 | **Phase 06 Gate 4 complete (2026-12-21).** Owner approved publication: public repository `najeebmosab/E-Commerce`, MIT, only `main` pushed (no force, no other branches), Gitleaks clean beforehand. First real GitHub runs: CI and Security green; Chromium E2E 363/363 twice after fixes; WebKit 60/60; Firefox 57/60 (informational). Fixes were test/workflow only (contested-coupon quote race, axe run before modal transitions end, Chromium installed in the browser workflow, `NG0913` dev hint ignored, workflow registration, reflow diagnostic); no business logic changed. Security settings enabled (Dependabot alerts and security updates, secret scanning, push protection, private vulnerability reporting, read-only workflow token, approval for outside-contributor workflows, branch protection with the three required checks, enforced for administrators). Eight Dependabot PRs left unmerged. Known deviation: six commits carry a `Claude-Session` trailer against DEC-111; not rewritten (needs a force push). Gate 5 not started. See `docs/handoff/PHASE_06_GATE_4_REPORT.md`. |
| DEC-114 | **Realistic business simulation and visual showcase (2026-12-21, branch `docs/realistic-business-showcase`, merged as PR #10 after owner approval).** Owner-approved: the local `ECommerce_Dev` database holds **synthetic** trading for a year (100 fictional customers on `example.com`, 500 orders, 15 coupons, sandbox payments, invoices, 30 refunds, stock movements). It was produced by driving the real API (so every business rule ran) plus one dev-only, timestamp-only time-shift step, with a marker that refuses a second batch; reconciliation 33/33, 12 simulation checks, and a before/after comparison proved nothing existing changed (products, images, accounts and the two earlier test orders are byte-identical). A first batch had an unrealistic customer-order distribution (one customer with 101 orders); with the owner's explicit approval `ECommerce_Dev` was restored from a verified backup (backups kept in `C:\Dev-backups`, outside the repository) and the corrected generator rerun. The administrator signed in through their own browser session; no administrator password was handled. 169 WebP screenshots (English, Arabic, Hebrew; light and dark; 320 to 1920 px) replace the placeholder-based pictures; the real name of the developer test account is masked in them. **Owner decision:** the catalogue and its initial stock rows are dated December 2026, after the start of the simulated year; they are preserved, not backdated (documented limitation). Application code, tests and configuration were not changed. Gate 5 was not started and nothing was deployed. |
