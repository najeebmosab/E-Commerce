# Demo catalog expansion

2026-12-12 (DEC-069). Stage 04 stays open. Tool and picture licence: [tools/demo-catalog](../../../tools/demo-catalog/README.md).

## Counts in `ECommerce_Dev`

| | Before | After |
|---|---|---|
| Categories (main / sub) | 10 (6 / 4) | 32 (8 / 24) |
| Brands | 5 | 15 |
| Products | 9 | 150 |
| Variants | 14 | 480 |
| Pictures | 13 | 579 |
| Accounts | 1 | 1 |

## Distribution

- Status: 120 published, 20 draft, 10 archived.
- Variants per product: one 8, two 21, three 91, four 16, six 11, nine 3. Options used: colour or finish, and size.
- Published products: 97 in stock, 17 low (5 or fewer), 6 out. Variants: 339 / 84 / 57.
- Lowest price per product: under 150 ILS 54, 150 to 599 ILS 73, 600 ILS and up 23.
- Products per main category: 18 to 20.

## Disk and resources

Stored pictures 11 MB (579 WebP files). Generator output 58 MB (not in Git, can be deleted and rebuilt). 81 GB free afterwards. Rendering about 15 minutes; loading 65 seconds, under 190 MB of memory, one product at a time.

## Verification

| Check | Result |
|---|---|
| Rehearsal on a throwaway database: dry run, run killed half-way, resume, second run | One half-built product finished, 41 added, nothing added twice; then no change |
| `ECommerce_Dev`: dry run, run, second run | 141 added; second run added nothing |
| Earlier rows (fingerprints) and the 13 earlier picture files | Unchanged |
| `verify.sql`: SKUs, names, three languages, options and combinations, primary picture, publishing rules, stock equal to its movements | All 0 problems |
| `check-api.mjs`: paging, page cap, four sorts, category, brand, stock and price filters, search in three languages, sampled pictures | All passed |
| Backend suite (with two new tests) | 213 / 213 |
| Browser specs `storefront`, `journey-catalog`, `admin-products`, `catalog-languages` | 20 / 20 |
| Frontend unit tests and the other browser specs | Not rerun: no frontend code changed |

Screenshots: [screenshots](screenshots/). Storefront pictures are of `ECommerce_Dev`; **administration pictures are of the rehearsal database** (same data), because the owner's password is not used by the agent. The administration screens were therefore not opened on `ECommerce_Dev` itself.

## Defect found

[S4-10](../STAGE_04_DEFECTS.md): the storefront page size was capped at 100 instead of 48. Fixed.

## Limitations

- The pictures are rendered 3D illustrations with simple shapes, not photographs.
- A product's side, top and close-up views are in its first colour and are not tied to it, so they also show when another colour is chosen. Tying them would mean replacing those pictures.
- The floor shadow of some large items ends sharply at the edge of the picture.
- Arabic and Hebrew were written by the agent and have had no native review.
- Every description is unique and short.
- With 15 brands the filter panel is long; price and availability sit below the fold.
- The public limit of 300 requests a minute also counts pictures; fast browsing through many pages could now meet it.
- The page speed figures of Stage 04 were not measured again.
