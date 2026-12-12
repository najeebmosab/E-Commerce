# Stage 04 Plan: Catalog Management

**Status: prepared 2026-12-12, NOT APPROVED, not started.** It needs Stage 03 closed and the owner's go-ahead. It plans the approved [roadmap](IMPLEMENTATION_ROADMAP.md#stage-04--catalog-categories-brands-variants-images) scope and adds nothing to it.

**Goal:** an administrator manages the catalog; everyone browses it, in three languages.

## Sources that govern it

| Subject | Document |
|---|---|
| Requirements FR-CAT-01 to 09, FR-PRC-01 | [Functional requirements](../product/FUNCTIONAL_REQUIREMENTS.md) |
| Rules BR-CAT-01 to 08, BR-PRC-01 | [Business rules](../product/BUSINESS_RULES.md) |
| Acceptance AC-CAT-01 to 09, AC-PRC-01 | [Acceptance criteria](../product/ACCEPTANCE_CRITERIA.md) |
| Endpoints and errors | [API endpoints](../api/API_ENDPOINTS.md), [openapi.yaml](../api/openapi.yaml) |
| Tables and indexes | [Data dictionary](../database/DATA_DICTIONARY.md), [indexing](../database/INDEXING_STRATEGY.md) |
| Product status | [State machines](../architecture/STATE_MACHINES.md#product-status) |
| Uploads | [Security architecture](../security/SECURITY_ARCHITECTURE.md#file-uploads) |
| Pages PG-S01 to S03, PG-A02, PG-A03 | [Page specifications](../design/final/PAGE_DESIGN_SPECIFICATIONS.md) and the approved prototype |

**Starting point:** the catalog tables and domain classes exist from Stage 01. There are no catalog handlers, endpoints or pages yet. No migration is expected; if one is needed, it is proposed first.

## Steps

One at a time. Each ends with its tests passing and a local commit. Backend and frontend of a feature stay together.

| Step | Delivers | Covers | Proof |
|---|---|---|---|
| 1. Categories | Admin tree (PG-A03): create, rename, move, order, delete when unused; public `GET /categories` | Exactly two levels; names in three languages; duplicate names; concurrency | AC-CAT-03 |
| 2. Brands | Brand dialog; admin and public brand endpoints | A brand in use cannot be deleted | AC-CAT-02 (delete) |
| 3. Products and lifecycle | Admin list with search (name, SKU), status filter, paging; editor for names, descriptions, category, brand; status changes | Draft ↔ Published, Archived, restore to Draft; a product in no state but Published is public | AC-CAT-01, AC-CAT-09 (catalog part) |
| 4. Variants and SKUs | Up to two options; variants with SKU, price, opening stock, active flag | SKU unique ignoring case; price above 0, two decimals; opening stock recorded as a stock movement; sibling variants untouched | AC-CAT-04, 05, 07, AC-PRC-01 |
| 5. Images | Upload, alternative text, order, primary, per option value, delete; `GET /media/{storageKey}` | 5 MB, 25 megapixels, 8 images; signature check; re-encode to WebP; generated names outside the web root | AC-CAT-06, SEC-15, SEC-16, T-CAT-01 |
| 6. Public listing | Home (PG-S01) and products (PG-S02): search by name, filters (category, brand, price, in stock), sorting (newest, price up or down, name), paging (20, at most 48) | Published only; a main category includes its children; filter dialog on phones, side panel on desktop; empty and no-result states; filters kept in the address | AC-CAT-08 |
| 7. Product details | PG-S03: gallery, variant selection, price and availability, sold out, unavailable | Draft and archived are 404 | AC-CAT-04, AC-CAT-09 |
| 8. Demo catalog and closure | `seed-demo` for the catalog (refused in Production); end-to-end journey; query count and speed check; Lighthouse on list and detail | Invented content and own placeholder pictures only | E2E-04, [performance targets](../testing/QUALITY_GATES.md#performance-targets) |

Publishing requires an English name, a category, at least one image and at least one active priced variant (BR-CAT-01). A published product cannot lose its last image or active variant. Steps 3 to 5 build that rule up; it is complete and tested when step 5 ends.

## Rules for every step

| Area | Rule |
|---|---|
| Architecture | Handlers called directly, no mediator; rules in the domain; admin controllers derive from `AdminControllerBase` |
| Authorisation | Public reads are explicitly `[AllowAnonymous]`; every endpoint is added to the authorisation matrix test; hiding in the screen is never the protection |
| Validation | On the server, with field errors from the [error contract](../api/API_ERROR_CONTRACT.md); the forms show them |
| Concurrency | `rowVersion` on every edit; a conflict is reported, never overwritten |
| Languages | Interface texts in all three; content falls back as the [localization architecture](../architecture/LOCALIZATION_ARCHITECTURE.md) says |
| Design | Reuse the existing components: `product-card`, `price`, `stock-indicator`, `search-box`, `filter-chips`, `pagination`, `data-list`, `status-chip`, `tabs`, form fields, dialogs, toasts, empty, error and skeleton states. A new component only where none fits; it joins the gallery |
| Navigation | A link appears only when its page works (DEC-060). **No "add to cart" until the cart exists (Stage 06)** |
| Tests | Unit and integration tests per endpoint; browser tests in three languages, both themes, phone and desktop; axe |
| Machine | One heavy workload at a time; batched test runs with a checkpoint |

## Not in Stage 04

Cart, checkout, orders, coupons, payments; stock adjustments, movement history and low stock (Stage 05); dashboard and settings (Stage 08); anything in [out of scope](../product/OUT_OF_SCOPE.md).

## Decisions needed before starting

| Question | Recommendation |
|---|---|
| Add `SkiaSharp` 4.159.0 for image processing? It is named in the [approved stack](../architecture/TECHNOLOGY_STACK.md) to be added with image upload | Approve; recheck its version, licence, native files and advisories before adding |
| Add the two coverage-tool packages now (DV-03 plans the tool for this stage)? | Approve at the start, once the exact packages are named |
| The home page shows store contact details (FR-SET-01), but editing settings is Stage 08 | Show the seeded values, read-only |
| Prices and stock shown to visitors before the cart exists | Show both; purchase controls wait for Stage 06 |

## Risks

| Risk | Handling |
|---|---|
| Largest paint already about 3.9 s; the 2.5 s target applies to list and detail (PF-003) | Measure in step 6, not at the end; a miss is reported with options, the target is not lowered silently |
| Slow list queries or one query per row | At most 5 SQL commands per list request; check against the indexing strategy |
| Uploaded files are a new attack surface | Step 5 is reviewed on its own, with SEC-15 and SEC-16 |
| A longer browser suite on 8 GB | Batches |
| SE-001 | Reviewed again at this stage's closure |

## Exit

AC-CAT-01 to 09 (order history part of 09 is verified in Stage 07) and AC-PRC-01 pass; SEC-15, 16, 19 pass; the [common gate](../testing/QUALITY_GATES.md#gate-at-the-end-of-every-implementation-stage) passes; the owner reviews.
