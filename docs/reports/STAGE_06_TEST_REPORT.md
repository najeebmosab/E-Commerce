# Stage 06 test report

2026-12-14, development laptop, SQL Server 2022. Final revision `a0d0216`. The stage was closed on these results (DEC-076, [closure](STAGE_06_CLOSURE_REPORT.md)); the suites were not run again for the closure.

## Results

| Suite | Passed | Failed | Skipped | Run at |
|---|---|---|---|---|
| Backend (unit, architecture, integration on real SQL Server) | 269 | 0 | 0 | `dda1a6e` |
| Frontend unit and component | 207 | 0 | 0 | `dda1a6e` |
| Production-build checks | 7 | 0 | 0 | `dda1a6e` |
| Browser, batches 1 to 3 (52 + 79 + 92) | 223 | 0 | 0 | `dda1a6e` |
| Browser, batch 4 | 108 | 0 | 0 | `a0d0216` |
| **Total** | **814** | **0** | **0** | |

`a0d0216` differs from `dda1a6e` only in one line of `e2e/tests/storefront.spec.ts`, which only batch 4 runs. Application code is identical.

Also: backend build with warnings as errors, 0 warnings; lint clean; production build without warnings; `npm audit --omit=dev`, `e2e/` and .NET packages: 0 vulnerabilities; the full frontend audit is unchanged (1 high, 17 moderate, [SE-001](../security/SECURITY_EXCEPTIONS.md)).

**How it was run:** backend in Release, and the browser tests on ports 7180 and 4280 (`E2E_API_PORT`, `E2E_WEB_PORT`, `E2E_CONFIGURATION=Release`), because a development server was running. Debug and the default ports were not run. `test.ps1` as written was not run.

## What the new tests show

| Asked for | Test |
|---|---|
| Guest adds, changes, removes, undoes; only variant and quantity are stored | `cart.spec.ts` |
| Cart there after the browser is closed and opened | `cart.spec.ts` (persistent profile) |
| Guest, sign in, merge: 1 + 2 = 3; reload, sign out and in add nothing | `cart.spec.ts`, `CartTests` |
| Merge answer lost after saving, sent again with the same key | `cart.spec.ts`, `cart.service.spec.ts` |
| Parallel merges add once; parallel additions never pass the stock | `CartTests` |
| Capped merge says so; price change, less stock, withdrawn product | `cart.spec.ts`, `CartTests` |
| Second browser shows the same cart | `cart.spec.ts` |
| Another customer's address or cart is out of reach | `AddressTests`, `CartTests` |
| Administrators and anonymous callers refused; admin sees no cart or address book | `AuthorizationTests`, `cart.spec.ts`, `account.spec.ts` |
| A client price, impossible quantities, `[null]`: refused | `CartTests` |
| Address limit and single default, also in parallel | `AddressTests` |
| Address book by keyboard alone; profile; password | `account.spec.ts` |
| axe and no sideways overflow: en, ar, he × light, dark; 320 to 1440 px; product, cart, address dialog and list | `cart-languages.spec.ts` |
| Phone buy bar above the tab bar, hiding nothing | `cart-languages.spec.ts` |
| A cart costs the same few database commands however many lines | `CartTests` |

## Screenshots

24 in [stage-06/screenshots](stage-06/screenshots/) (en light, ar dark, he light), made with `SHOTS=1 npx playwright test screenshots-stage-06`, run by itself. Earlier stages' pictures were not regenerated.

## Test corrections made

Three older expectations in `storefront.spec.ts`: a sold-out product now says so twice (indicator and disabled button); "Products: 26" also matched the filter button; the price chip was picked by "25", which a random brand name can contain. `shells.spec.ts` now expects the cart link for guests.

## Not verified

- Response times of the new endpoints against the targets: not measured. Performance findings were not re-measured.
- Screen reader, real devices, browsers other than Chromium, native review of the Arabic and Hebrew texts: [deferred verification](../testing/QUALITY_GATES.md#deferred-verification).
- Coverage was not measured again.
