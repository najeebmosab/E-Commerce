# Test Strategy

xUnit (backend), Vitest (Angular), Playwright (end to end), real SQL Server for anything the database decides. Stage 01 set up the foundation tests ([results](../reports/STAGE_01_TEST_REPORT.md)).

## Levels

| Level | Tool | Covers | Speed |
|---|---|---|---|
| Domain unit | xUnit | Price calculation, coupon rules, every order and payment transition (allowed and refused), cart merge | milliseconds, no I/O |
| Application and integration | xUnit + `WebApplicationFactory` + SQL Server | Every endpoint through HTTP: validation, authorization, ownership, transactions, constraints, background jobs | seconds |
| Concurrency | Same, with parallel requests | Stock, coupon, idempotency, cancel/pay/expire races | seconds |
| Contract | xUnit | Generated OpenAPI matches [openapi.yaml](../api/openapi.yaml) | fast |
| Architecture | xUnit (reflection) | Dependency directions | fast |
| Frontend unit and component | Vitest + jsdom | Pipes, stores, interceptors, guards, form validation, component states, ng-bootstrap integration, translation key parity | fast |
| End to end | Playwright (Chromium) | Critical journeys in a real browser, accessibility scans, layouts | minutes |

Most tests are domain and integration. End-to-end tests are few and cover journeys, not rules.

## Database in tests

**No EF in-memory or SQLite provider** for anything involving constraints, transactions, collation or concurrency: they behave differently from SQL Server.

- A fixture creates `ECommerce_Test_<random>` on the local instance, applies the real migrations, and drops it afterwards.
- Tests that change data do so in a transaction that is rolled back. A reset tool is added only if features make that insufficient.
- The connection string comes from an environment variable. The fixture **refuses to run** against a database whose name does not start with `ECommerce_Test_`.
- Time is controlled with `FakeTimeProvider`, so expiry and token lifetimes are tested without waiting.
- E-mail and files go to temporary folders.

## Concurrency tests

Start N requests behind a barrier so they overlap, then assert on the database, not just on responses: exact order count, final stock, redemption count, movement rows. Each is run 20 times in a row before it is trusted.

## Critical journeys (Playwright)

| ID | Journey |
|---|---|
| E2E-01 | Guest browses, adds to cart, registers, cart merges, pays by Cash on Delivery |
| E2E-02 | Electronic payment fails, then succeeds |
| E2E-03 | Customer cancels an order; stock returns |
| E2E-04 | Admin creates a product with variants and an image, publishes it, a customer finds it |
| E2E-05 | Admin fulfils an order to Delivered; marks another Delivery failed |
| E2E-06 | Late payment appears on the dashboard; admin records the refund |
| E2E-07 | Admin deactivates a customer who is signed in; their next action sends them to sign-in |
| E2E-08 | E2E-01 in Arabic, and in Hebrew: direction, translations, cart preserved on language switch |
| E2E-09 | Checkout and product creation by keyboard only |

Responsive and accessibility runs visit every page at the eight widths, in light and dark. Because Bootstrap is mirrored by a build step, they run in all three languages and also check overlay position and keyboard behaviour in right-to-left.

## Additional tests from the architecture

Acceptance criteria (`AC-*`) are the primary list. These cover decisions made in Phase 03.

| ID | Test |
|---|---|
| T-AUTH-01 | Registration with a `role` member is rejected; the account created is a Customer |
| T-AUTH-02 | Refresh rotates the token; the old one no longer works |
| T-AUTH-03 | Reuse after 10 s revokes the session; reuse within 10 s gets `refresh_superseded` |
| T-AUTH-04 | Two tabs refreshing at once both end up signed in |
| T-CAT-01 | An edit that would leave a published product without an image or active variant is refused |
| T-INV-01 | A repeated adjustment with the same `clientRequestId` changes stock once |
| T-ORD-01 | Cancel and ship at the same moment: exactly one succeeds |
| T-ORD-02 | Expiry sweep and payment success at the same moment give one consistent final state |
| T-ORD-03 | Delivery failure leaves stock and coupon count unchanged and records the reason |
| T-PAY-01 | The simulator's notification passes the real signature check; a modified one does not |
| T-PAY-02 | A success processed after the deadline but before the sweep expires the order and flags a refund |
| T-PAY-03 | Recording refunds: duplicate charge leaves order Paid; cancelled order becomes Refunded only after all flagged charges |
| T-DB-01 | Each constraint listed in the constraints document rejects a violating insert |

## Required by AC-NFR-15

AC-INV-05, AC-CHK-06, AC-PAY-04, AC-PAY-08, AC-PRC-04, AC-USR-06 must be in the suite.

## One command

`dotnet test` (backend), `npm test` (frontend), `npm run e2e`; a root script runs all three.
