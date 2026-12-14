# Stage 04 implementation report: catalog management

2026-12-12. Authorised by DEC-064; decisions DEC-064 to DEC-068. **Stage 04 was closed on 2026-12-14** ([closure report](STAGE_04_CLOSURE_REPORT.md)); this report describes the state of 2026-12-12.

Tested revision: `5236c28`. Steps and their commits: [checkpoint](../implementation/STAGE_04_CHECKPOINT.md).

## What works

| Who | What |
|---|---|
| Visitor, no sign-in | Home with hero, category tiles and new arrivals; product list with search, category, brand, price and availability filters, four sorts and paging, all kept in the address; product page with gallery, options, price, availability and SKU; store details in the footer |
| Administrator | Categories (two levels), brands, products (draft, published, archived), up to two options and their variants with SKU, price and opening stock, up to eight pictures, product list with search by name or SKU and status counts |
| Developer | `seed-demo` adds the invented catalog, only where there is none |

Three languages, right-to-left, light and dark, from 320 px up. Administration operations are authorised on the server.

## Database and API

No schema change and no migration. The API follows the [contract](../api/openapi.yaml): 25 catalog operations, their 21 response bodies and query parameters compared with the running application, no difference. The read-only additions of DEC-066 were already in the contract.

## Dependencies

Added as approved (DEC-064): SkiaSharp and SkiaSharp.NativeAssets.Linux.NoDependencies 4.159.0, coverlet.MTP 10.1.1, @vitest/coverage-v8 4.1.12. `Microsoft.Extensions.DependencyInjection.Abstractions` stayed at 10.0.12. Licences and conditions: [notices](../../THIRD_PARTY_NOTICES.md). Lighthouse 12.8.2 was fetched into a temporary folder for measurement, as in Stage 03; it is not a project dependency.

## Differences from the approved design

Left out because they belong to later stages or have no data in the contract: quick add, the buy bar, quantity stepper and add to cart, related products, specifications, delivery and payment promises, price tags on the hero, "only N left" on cards. VAT is shown as a rate only.

## Things to know

- **`ECommerce_Dev` has no administrator account.** The demo catalog is there and visible to visitors; to try the administration screens, create the first administrator as the [README](../../README.md#first-administrator) describes. No account or password was created for you.
- Pictures are files under `backend/src/ECommerce.Api/App_Data/media/`, outside Git. They belong with the database when it is copied.
- Publishing again moves a product to the top of "newest".
- The product page's browser title is "Product", not the product's name.
