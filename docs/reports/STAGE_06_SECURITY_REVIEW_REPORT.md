# Stage 06 security review

2026-12-14. A review by the implementer of the Stage 06 code, with the tests named. It is not an independent review. The stage was closed with the observations and the exception below recorded as non-blocking (DEC-076, [closure](STAGE_06_CLOSURE_REPORT.md)).

## Checked

| Concern | Result |
|---|---|
| Who may call | Cart and address endpoints need the Customer role. Only `POST /cart/preview` is anonymous. All 11 are in the matrix of `AuthorizationTests` |
| Other people's data | No endpoint takes a customer or cart id. Every query filters by the signed-in user; a foreign address is a 404 (`AddressTests`, `CartTests`) |
| Administrators buying | Refused by the server, not only hidden |
| Prices and totals from the client | Not accepted: unknown fields are rejected. Totals are computed from the database |
| Quantity abuse | 1 to 999, at most 50 lines, never above stock when added |
| Races | Every write locks the customer's row first; merge, add, address limit and default tested in parallel |
| Anonymous preview | 60 a minute per address; at most 50 lines; one query for the lines; stores nothing |
| What the preview reveals | A product never published gives no name, price or picture. The available quantity is what the public product API already gives |
| Caching | Cart and address answers are `no-store` |
| Browser storage | Variant and quantity, and for a pending merge the key and user id. No token, price or personal data. Input is cleaned on reading |
| Shared browser | Guest lines leave the browser once sent for merge; lines pending for one account are never given to another |
| Markup in addresses | Shown as text (Angular binding); no `innerHTML` |

## Found and fixed

`{"items":[null]}` passed validation and caused a 500, also anonymously (S6-04).

## Observations, not changed

- From reading the code, not run: the administrator's product options request (`options: [null]`, earlier stage) probably fails the same way. Administrators only; no data is affected.
- One merge key is remembered per cart ([limit](STAGE_06_IMPLEMENTATION_REPORT.md#limits-to-know)).

## Standing exception

SE-001 (`tar`, development tooling) is still open and not fixed.
