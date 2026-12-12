# Stage 04 Plan: Catalog Management

**Status: revised 2026-12-12 after review against the approved documents. NOT AUTHORISED, not started.** No code, package or database change has been made. It plans the approved [roadmap](IMPLEMENTATION_ROADMAP.md#stage-04--catalog-categories-brands-variants-images) scope and adds nothing to it.

**Goal:** an administrator manages the catalog; everyone browses it without signing in, in three languages.

Contents: [scope and traceability](#scope-and-traceability) · [review findings](#review-findings) · [rules for every step](#rules-for-every-step) · [sequence](#implementation-sequence) · [technical choices](#technical-choices) · [open decisions](#open-decisions) · [exit](#exit) · [dependency review](STAGE_04_DEPENDENCY_REVIEW.md)

## Sources

[Requirements](../product/FUNCTIONAL_REQUIREMENTS.md), [business rules](../product/BUSINESS_RULES.md), [acceptance criteria](../product/ACCEPTANCE_CRITERIA.md), [schema](../database/schema.sql), [API endpoints](../api/API_ENDPOINTS.md) and [openapi.yaml](../api/openapi.yaml), [error contract](../api/API_ERROR_CONTRACT.md), [security architecture](../security/SECURITY_ARCHITECTURE.md), [localization](../architecture/LOCALIZATION_ARCHITECTURE.md), [state machines](../architecture/STATE_MACHINES.md#product-status), [page specifications](../design/final/PAGE_DESIGN_SPECIFICATIONS.md) and the prototype in `docs/design/final/` (read only).

## Scope and traceability

| Requirement | Rules | Acceptance | Steps | Note |
|---|---|---|---|---|
| FR-CAT-01 manage and browse products | BR-CAT-01 | AC-CAT-01 | 3, 6, 7, 9 | |
| FR-CAT-02 brands | BR-CAT-06 | AC-CAT-02 | 2, 8 | |
| FR-CAT-03 categories | BR-CAT-02, 06 | AC-CAT-03 | 1, 6, 8 | |
| FR-CAT-04 variants | BR-CAT-03 | AC-CAT-04 | 4, 7 | At most two options |
| FR-CAT-05 unique SKU | BR-CAT-04 | AC-CAT-05 | 4 | |
| FR-CAT-06 images | BR-CAT-05 | AC-CAT-06 | 5 | |
| FR-CAT-07 price and stock per variant | BR-PRC-01, BR-INV-01 | AC-CAT-07 | 4, 7 | Stock changes after creation are Stage 05 |
| FR-CAT-08 search, filter, sort, paging | BR-CAT-07 | AC-CAT-08 | 8, 9 | |
| FR-CAT-09 product status | BR-CAT-01, 08 | AC-CAT-01, 09 | 3 | "Past orders still display" verified in Stage 07 |
| FR-PRC-01 variant prices | BR-PRC-01 | AC-PRC-01 | 4 | |
| FR-INV-01 (opening stock only) | BR-INV-01, 05 | — | 4 | Inventory screens are Stage 05 |
| FR-SET-01 (display only) | BR-SET-01, 03 | — | 6 | Editing settings is Stage 08 |
| FR-LOG-01 (writing entries only) | BR-LOG-01 | — | 3, 4, 5 | The activity page is Stage 08 |
| NFR-08 to 12, 14 | BR-L10N-01 | AC-NFR-08 to 12, 14 | all, 10 | |

**Not in Stage 04:** cart, any "add to cart" control, checkout, orders, coupons, payments; stock adjustment, movement history, low stock; dashboard, settings editing, activity page; everything in [out of scope](../product/OUT_OF_SCOPE.md).

**The prototype shows more than the requirements in places.** Left out, because it would widen scope or imitate features that do not exist:

| In the prototype | Stage 04 |
|---|---|
| Quick-add button on product cards; buy bar, quantity stepper and "Add to cart" on the product page | Omitted until Stage 06 |
| "More to explore" products on the product page (not in PG-S03) | Omitted |
| Specifications list with free-form entries (no data for it) | Brand, category and SKU only |
| Delivery and payment promises on home and product pages | Omitted until those features exist |
| Price tags on the home picture that point at particular products | Picture and a link to all products |

## Review findings

What the first version of this plan missed or got wrong.

| Finding | Handled in |
|---|---|
| `GET /store` (store details for the home page) was not listed; there are **25** new endpoints: 6 public, 19 for administration | Step 6 |
| BR-LOG-01 audit entries for product, price and stock changes were missing. No audit writer exists; accounts write entries directly | Step 0 |
| The client sends no `Accept-Language`, so catalog text would always be English | Step 0 |
| Archived → Published has no error code in the contract | Step 3 |
| The editor in the prototype has no screens for options, opening stock, or Arabic and Hebrew descriptions and alternative text, which the contract has | Steps 3 to 5; the owner reviews them on screen |
| No endpoint deletes a variant, so changing options after variants exist is undefined | [Decision 2](#open-decisions) |
| The prototype shows data no response returns | [Decision 3](#open-decisions) |
| All translation files load at start-up; the localization document says per route | [Decision 4](#open-decisions) |
| `coverlet.collector` does not work with the project's test platform | [Dependency review](STAGE_04_DEPENDENCY_REVIEW.md) |

## Rules for every step

| Area | Rule |
|---|---|
| Architecture | Handlers called directly, no mediator; rules in the domain; admin controllers derive from `AdminControllerBase` |
| Database | **No migration expected**: the catalog, inventory, settings and audit tables exist. Any change is proposed first |
| Authorisation | Public reads are explicitly `[AllowAnonymous]`; every endpoint is added to the authorisation matrix test; anonymous, customer and administrator are each tested |
| Validation | On the server, with field errors from the error contract; forms show them under the field and in the summary |
| Concurrency | `rowVersion` where the contract has it; a conflict is reported, never overwritten |
| Rate limits | As listed per endpoint (300 a minute; uploads 20 a minute per user) |
| Navigation | A link appears only when its page works (DEC-060) |
| Design | Existing components and tokens first; a new component only where none fits, and it joins the gallery |
| Screens | Loading, empty and error states; light and dark; right-to-left and left-to-right; 320 px first |
| Contract | A change is made in `docs/api/tools/api_spec.py` and regenerated |
| Machine | One heavy workload at a time; browser tests in foreground batches with a checkpoint |

## Implementation sequence

Each step ends with its tests passing and a local commit, backend and frontend together.

### 0. Preparation

| | |
|---|---|
| Backend | Install the approved packages and review the lock-file changes; rate-limit policies for the new groups; one small audit writer (same transaction as the change) |
| Frontend | Interceptor sending `Accept-Language`; catalog data reloads when the language changes, without a page reload |
| Database, endpoints | None |
| Security | Audit entries hold no secrets; dependency audits after installing |
| Tests | Interceptor unit test; full build and existing suites once, because dependencies changed |

### 1. Categories and subcategories

| | |
|---|---|
| Backend | Create, rename, move, order, delete when unused; two levels; unique English name among siblings; server-made slug |
| Frontend | PG-A03: two-level tree, create and edit dialog with three languages, "delete blocked" explanation; admin navigation link |
| Database | `Categories`, `CategoryTranslations` |
| Endpoints | adminListCategories, adminCreateCategory, adminUpdateCategory, adminDeleteCategory, listCategories |
| Reuse | `form-field`, `sheet-frame`, confirm dialog, `search-box`, empty and error states, toasts. New: tree row |
| Security | Admin only for changes; names shown as text |
| Acceptance | AC-CAT-03 (creation and third level refused) |
| Tests | Depth, duplicate name, category with children or products, move rules, concurrency; browser: keyboard-only create and delete |

### 2. Brands

| | |
|---|---|
| Backend | Add, rename, delete when unused |
| Frontend | Brands dialog on the products page (add, **rename**, delete) |
| Database | `Brands` |
| Endpoints | adminListBrands, adminCreateBrand, adminUpdateBrand, adminDeleteBrand, listBrands (only brands with published products) |
| Reuse | `sheet-frame`, `form-field` |
| Security | Admin only for changes |
| Acceptance | AC-CAT-02 (a brand in use cannot be deleted) |
| Tests | Duplicate name, in use, concurrency |

### 3. Products and lifecycle

| | |
|---|---|
| Backend | Draft create and edit; slug from the English name, fixed afterwards; status changes Draft → Published → Draft or Archived, Draft → Archived, Archived → Draft; other changes refused with `invalid_transition` (contract addition); publishing needs English name, category, image and active priced variant |
| Frontend | PG-A02 editor: names and descriptions in three languages, category, brand, status, archive confirmation |
| Database | `Products`, `ProductTranslations`, `AuditLogEntries` |
| Endpoints | adminCreateProduct, adminGetProduct, adminUpdateProduct, adminSetProductStatus |
| Reuse | `form-field` (selects and text areas), `status-chip`, `error-summary`, confirm dialog |
| Security | Description is plain text (SEC-19); audit entry for each change |
| Acceptance | AC-CAT-01, AC-CAT-09 (catalog part) |
| Tests | Every transition and refusal; publish refused with each requirement missing (success is tested in step 5); concurrency |

### 4. Variants and SKUs

| | |
|---|---|
| Backend | Up to two options with values and optional colour; variants with SKU, price, active flag; opening stock creates the inventory row and, when above zero, an `Initial` movement |
| Frontend | Options editor and variant list in the product editor; opening stock entered once, read-only afterwards |
| Database | `ProductOptions` and values with translations, `ProductVariants`, `InventoryItems`, `StockMovements`, `AuditLogEntries` |
| Endpoints | adminSetOptions, adminCreateVariant, adminUpdateVariant |
| Reuse | `form-field`, `toggle-switch`, `price`. New: option and value rows |
| Security | Server validates price (above 0, two decimals), stock (0 or more), option combination |
| Acceptance | AC-CAT-05, AC-CAT-07, AC-PRC-01 |
| Tests | Duplicate SKU in any letter case; two requests with the same SKU; third option refused; duplicate combination; the last active variant of a published product cannot be deactivated |

### 5. Secure image upload and processing

| | |
|---|---|
| Backend | The six [upload rules](../security/SECURITY_ARCHITECTURE.md#file-uploads) in order; SkiaSharp re-encodes to WebP; file store outside the web root (`Storage` setting); file removed if saving the record fails; `GET /media/{storageKey}` with long cache and `nosniff` |
| Frontend | Upload with preview, alternative text in three languages, primary choice, order, option value, delete |
| Database | `ProductImages`, `ProductImageTranslations` |
| Endpoints | adminUploadImage, adminUpdateImage, adminDeleteImage, getImage |
| Reuse | `product-stage`, `form-field`, confirm dialog. New: image list with a native file input |
| Security | 5 MB request limit before buffering; signature check; pixel limit before decoding; 8 images; one decode at a time to bound memory; client file name never used |
| Acceptance | AC-CAT-06; publishing now succeeds end to end (AC-CAT-01) |
| Tests | SEC-15 (renamed script, SVG, oversized, 30 megapixels), SEC-16 (traversal), **truncated and malformed JPEG, PNG and WebP answer 422 and the server keeps running**, metadata removed; T-CAT-01 |

### 6. Public catalog listing

| | |
|---|---|
| Backend | Published products only, paged (20, at most 48 on the storefront), newest first, stable order; lowest active price; in stock if any active variant has stock |
| Frontend | PG-S01 home (categories, newest products, store contact details, empty store) replacing the temporary screen; PG-S02 grid; categories in the navigation |
| Database | Read only, plus the seeded `StoreSettings` row |
| Endpoints | listProducts, getStoreInfo |
| Reuse | `product-card` (stock shown as in or out of stock), `pagination`, skeleton, empty and error states |
| Security | Anonymous; no settings secrets; no draft or archived data in any response |
| Acceptance | AC-CAT-01 (lists), AC-NFR-14 |
| Tests | Anonymous browsing; at most 5 SQL commands per list request; every match exactly once across pages |

### 7. Product details

| | |
|---|---|
| Backend | One published product with options, variants, availability and images; 404 for draft, archived or unknown |
| Frontend | PG-S03: gallery, variant choice, price and availability that follow it, sold out, unavailable |
| Database | Read only |
| Endpoints | getProduct |
| Reuse | `product-stage`, `radio-cards`, `price`, `stock-indicator`. New: swipeable gallery, keyboard operable |
| Security | Same 404 for hidden and unknown |
| Acceptance | AC-CAT-04, AC-CAT-09 |
| Tests | Variant choice by keyboard and touch in both directions; direct address of a draft |

### 8. Search, filtering, sorting, pagination

| | |
|---|---|
| Backend | Name search in the request language and English, wildcards escaped; category (a main one includes its children), brands, price range on the lowest active price, in stock; newest, price up or down, name, each with a fixed tie-breaker |
| Frontend | Search box, filter dialog with result count on phones, side panel on desktop, removable tags, no-results state; everything kept in the address |
| Database | Existing indexes; plans checked |
| Endpoints | listProducts (parameters) |
| Reuse | `search-box`, `filter-tag`, `sheet-frame`, `pagination` |
| Security | Lengths and ranges validated; unknown sort refused |
| Acceptance | AC-CAT-08 |
| Tests | Each filter and sort on more than one page; combinations; page size above the cap; Arabic and Hebrew search; back button restores the view |

### 9. Administrative catalog management

| | |
|---|---|
| Backend | All products with search by name or SKU, status filter, paging |
| Frontend | PG-A02 list (table on wide screens, rows on phones) joining the editor of steps 3 to 5; admin navigation |
| Database | Read only |
| Endpoints | adminListProducts |
| Reuse | `data-list`, `filter-chips`, `status-chip`, `search-box`, `pagination` |
| Security | Admin only, checked by the server |
| Acceptance | AC-NFR-09 (product management by keyboard alone) |
| Tests | Customer and guest refused; one keyboard-only journey from new product to published |

### 10. Localization and validation

A pass over steps 1 to 9, not new features.

| | |
|---|---|
| Content | English required, Arabic and Hebrew optional with per-field fallback; each input has its own direction and language; clearing removes the translation |
| Interface | All texts in three languages, including every new error code and field rule |
| Direction | SKUs and prices stay left to right; gallery and breadcrumbs mirror |
| Acceptance | AC-NFR-11, AC-NFR-12 |
| Tests | Key parity; fallback integration tests; browser runs in three languages and both themes; axe |

### 11. Development seed data

| | |
|---|---|
| Backend | `seed-demo` command, catalog part of the [seed plan](../database/SEED_DATA_PLAN.md): 10 categories in two levels, 5 brands, 9 products (one with two options and six variants, one draft, one archived), created through the application's own handlers. Refuses Production; does nothing when a catalog exists |
| Images | The project's own placeholder renders, through the real upload pipeline |
| Database | Adds rows; never deletes or resets ([decision 5](#open-decisions)) |
| Tests | Runs on a disposable database; second run changes nothing; refused in Production |

A separate deterministic set (500 products, 1,500 variants) for speed measurement is created only in a disposable test database.

### 12. Automated testing and final verification

| | |
|---|---|
| Journey | E2E-04: administrator creates a product with variants and an image, publishes it, a visitor finds it |
| Suites | Backend, frontend, production checks, browser suite in batches, on one final revision |
| Coverage | Measured and reported; the floors are judged in Stage 09 (DV-03) |
| Speed | p95 of read endpoints, SQL query times, Lighthouse on list and detail against the [targets](../testing/QUALITY_GATES.md#performance-targets). The largest paint is about 3.9 s today (PF-003), so the 2.5 s target is likely to be missed: it is reported with options, and neither the target nor the scope changes without the owner |
| Security | SEC-15, 16, 19; dependency audits; SE-001 review |

## Technical choices

Routine choices the documents leave open. Say if any should differ.

| Subject | Choice |
|---|---|
| Stored image size | Longest side reduced to 1600 px before encoding; no thumbnails |
| Primary image | The first upload; deleting it promotes the next by order |
| Publish rules under concurrency | The check and the change in one transaction on the product row |
| Price filter and price sort | The lowest active variant price, the one shown on the card |
| Guest sees stock | As the contract says: availability per variant on the product page |

## Open decisions

| # | Question | Recommendation |
|---|---|---|
| 1 | **Authorise Stage 04 and these installations:** `SkiaSharp` and `SkiaSharp.NativeAssets.Linux.NoDependencies` 4.159.0, `coverlet.MTP` 10.1.1 (instead of `coverlet.collector`), `@vitest/coverage-v8` 4.1.12, and if the restore needs it `Microsoft.Extensions.DependencyInjection.Abstractions` 10.0.12 → 10.0.16. SkiaSharp's native file bundles libraries under licences outside the allowed list (FreeType Licence, IJG, libpng, zlib, ICU, Adobe DNG SDK) | Approve, with the notices added to `THIRD_PARTY_NOTICES.md` |
| 2 | **Options on a product that already has variants.** Variants cannot be deleted, and a variant must have one value per option | The number of options is fixed once the first variant exists; values can still be added, renamed, and removed while unused. A wrong choice means archiving the product and making a new one with new SKUs. The alternative, converting variants, changes the contract |
| 3 | **The approved design shows data the API does not return:** pictures on category tiles; variant count and SKU in the admin list; counts on the status filters | Add them as read-only response fields (no database change): the category picture is the newest published product's primary image. Otherwise the screens are simplified |
| 4 | **Translation loading.** The approved document says each route loads its own file; the application loads all four at start-up, so shoppers also download admin texts | Keep it: it is the behaviour made reliable in VR-001. Correct the document |
| 5 | **May `seed-demo` add the demo catalog to `ECommerce_Dev`** so that you can review it? It only adds, and only when there is no catalog | Yes |

## Risks

| Risk | Handling |
|---|---|
| Uploaded files are a new attack surface, decoded by native code | Step 5 reviewed on its own; malformed-file tests; keep SkiaSharp current |
| SkiaSharp releases very often | Pin exactly; review at each stage closure |
| Largest paint target (PF-003) | Measure from step 6, not only at the end |
| Longer browser suite on 8 GB | Batches and a checkpoint |

## Exit

AC-CAT-01 to 09 (order-history part of 09 in Stage 07) and AC-PRC-01 pass; SEC-15, 16 and 19 pass; `openapi.yaml` matches the code; the [common gate](../testing/QUALITY_GATES.md#gate-at-the-end-of-every-implementation-stage) passes; the owner reviews on screen.
