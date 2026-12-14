# Stage 06 Plan: Customer Accounts and Shopping Cart

**Status: prepared 2026-12-14, not authorised. Nothing is implemented.** It plans the approved [roadmap](IMPLEMENTATION_ROADMAP.md#stage-06--customer-accounts-and-shopping-cart) scope and adds nothing to it.

**Goal:** a customer keeps an address book, and a guest or a customer keeps a cart that survives a browser restart and follows the account.

## First task

**Stage 06, step 1:** the address book API, `GET`, `POST`, `PUT`, `DELETE /api/v1/me/addresses` and `PUT /api/v1/me/addresses/{addressId}/default`, with its tests. Nothing starts before the owner authorises the stage.

## Scope

| Requirement | Rules | Acceptance | Steps |
|---|---|---|---|
| FR-USR-03 profile and addresses | BR-USR-04, BR-CHK-02 | AC-USR-03 | 1, 2 |
| FR-CART-01 guest and customer carts | BR-CART-01 | AC-CART-01 | 3, 5 |
| FR-CART-02 add, remove, change | BR-CART-02 | AC-CART-02 | 4, 5 |
| FR-CART-03 merge after sign-in | BR-CART-03 | AC-CART-03 | 4, 5 |
| FR-CART-04 the cart persists | BR-CART-01 | AC-CART-04 | 4, 5 |
| FR-CART-05 the server decides price and stock | BR-CART-02, 04 | AC-CART-05 | 3, 4 |

**Not in Stage 06:** checkout, orders, payments, coupons (Stage 07); administration of customers (Stage 08). Name, phone, language and password editing exist since Stage 02.

**Expected changes:** no migration (`CustomerAddresses`, `Carts`, `CartItems` exist), no new package, the endpoints already in the [contract](../api/API_ENDPOINTS.md).

## Steps

Each ends with its tests passing and a local commit.

| # | Backend | Frontend | Tests |
|---|---|---|---|
| 1 | Address book: list, create (at most 10), update, delete, set default; one default per customer | — | Another customer's address is a 404; anonymous and admin refused; the limit and the default under parallel requests |
| 2 | — | Address book on the profile page (PG-S07) | Keyboard only; en, ar, he; light and dark |
| 3 | `previewGuestCart`: prices and checks up to 50 lines, stores nothing, 60 a minute | — | A price from the client is refused; unavailable and over-stock lines flagged; delivery fee and free threshold from the settings |
| 4 | Server cart: read, add, set quantity, remove, and merge (T9 of the [transaction strategy](../database/TRANSACTION_STRATEGY.md)) | — | AC-CART-03 as written; parallel adds and merges; ownership |
| 5 | — | Guest cart in the browser, "add to cart" on the product page, cart page (PG-S04), header count, merge after sign-in | Browser restart, second browser, sign-in with a guest cart; phone and desktop |
| 6 | — | — | Full suites on one revision, reports |

## Risks

| Risk | Handling |
|---|---|
| Two tabs or devices changing one cart | Lock order of the transaction strategy (cart before inventory); quantity setting is idempotent |
| Merge applied twice | `mergeKey`, kept on the cart |
| A browser-held cart edited by hand | Only variant and quantity are read; the server prices and caps it |
| Stored cart of one customer left on a shared browser | The guest cart is cleared once merged, and no server cart is kept in the browser |

## To decide at authorisation

| Question | Proposal |
|---|---|
| The cart page has a "Checkout" button in the design, and checkout arrives in Stage 07 | Leave the button out until the page exists, as for navigation (DEC-060) |
| `mergeKey`: the contract says a repeat returns the cart unchanged, even with other items | Keep it. Refusing a mismatch, as inventory adjustments now do, needs a new column and so a migration |
