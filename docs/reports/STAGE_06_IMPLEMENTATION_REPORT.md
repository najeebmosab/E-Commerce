# Stage 06 implementation report: accounts and shopping cart

2026-12-14. Built as [planned](../implementation/STAGE_06_PLAN.md), authorised by DEC-075. **The stage is closed** (DEC-076, [closure](STAGE_06_CLOSURE_REPORT.md)), at revision `a0d0216`. Checkout, orders and payments are not started.

## What works

| Requirement | What was built |
|---|---|
| FR-USR-03 profile and addresses | On the profile page: details (name, phone, language), password, and an address book (add, edit, delete, default; at most 10). Administrators have no address book |
| FR-CART-01 guest and customer carts | A guest shops without signing in; the cart is kept in the browser and survives closing it. A customer's cart is on the server |
| FR-CART-02 add, remove, change | "Add to cart" on the product page; on the cart page a stepper, remove with undo, and "change to the available number" |
| FR-CART-03 merge after sign-in | Quantities are added, capped at the stock, and what changed is said. A repeat of the same merge adds nothing |
| FR-CART-04 persistence | The same cart on another browser or device |
| FR-CART-05 the server decides | Prices, stock and totals come from the database. A client price is rejected as an unknown field |

The cart link and its count are in the header and the phone tab bar. There is **no checkout button** (DEC-075). English, Arabic and Hebrew, light and dark.

**API:** 11 endpoints, all already in the [contract](../api/API_ENDPOINTS.md). No migration, no new package.

## Where the result differs from the plan or the design

- The plan says name, phone, language and password editing exist since Stage 02. Only their API existed. AC-USR-03 needs the screens, so they were built.
- The prototype lowers a quantity by itself when stock drops. The cart flags the line and lets the customer change it (AC-CART-05).
- The prototype's "Check out" button and the guest note about paying are left out or reworded.
- No "add" button on product cards; the plan puts adding on the product page.

## Choices made while building

Recorded in [DECISIONS.md](../../DECISIONS.md#stage-06-implementation-notes). The owner can change any of them.

## Limits to know

| Limit | Detail |
|---|---|
| Only the last merge key is remembered | The approved contract. A repeat of a merge adds nothing **unless another browser merged into the same account between the lost answer and the retry**; then the retry adds its items again (still capped at stock). Closing this needs a stored list of keys, which is a migration |
| A merge that fails, then sign-out | The lines waiting to be merged are not shown to the guest. They are merged when the same customer signs in again, and dropped if another one does |
| No stock is reserved | DEC-032: order placement (Stage 07) takes stock |

## Commits

`f33b53e` API · `2178663` screens · `dcf99f6` browser tests and screenshots · `8a5e048`, `e93bdd1` fixes · `4a074ba` to `a0d0216` test corrections.

## Related

[Tests](STAGE_06_TEST_REPORT.md) · [security review](STAGE_06_SECURITY_REVIEW_REPORT.md) · [defects](STAGE_06_DEFECTS.md) · [screenshots](stage-06/screenshots/)
