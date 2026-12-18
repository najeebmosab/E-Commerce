# Stage 07 Security Review (checkout, orders, coupons, sandbox payments, local e-mail)

Scope: everything added in Stage 07, reviewed against `docs/security/SECURITY_ARCHITECTURE.md`, `AUTHORIZATION_MATRIX.md` and `THREAT_MODEL.md`. The review is of the code and of the automated tests that exercise it. It is not a penetration test and not a compliance claim. Real-device, non-Chromium and screen-reader testing remain deferred, as before.

## Summary

No open high or medium finding. Three low observations are recorded as non-blocking (SEC7-01 to SEC7-03). Nothing was found that needs a change of design.

## What was checked, and the evidence

| Area | Finding | Evidence |
|---|---|---|
| Who may buy | Only the `Customer` policy reaches checkout, orders and payments. A visitor gets 401, an administrator 403 (and the page sends an administrator to `/unauthorized`). | `AuthorizationTests` matrix, `OrderPlacementTests` admin refusal; `customer-guard.spec.ts`; browser test "an administrator does not buy" |
| Ownership (IDOR) | Every order, invoice, cancel, payment attempt and session is looked up by the caller's id. Another customer's order is `404`, never `403`, so existence is not revealed. | `MyOrdersTests`, `OrderCancelTests` ownership, `PaymentStartTests`, simulator "not the owner" |
| Prices, totals, stock, tax, discount, payment state | Decided only by the server. The request carries `expectedTotal` for the customer's consent; the server recomputes and answers `409 total_changed` with its own quote. No request member can set a price, a status or a payment state (explicit request classes, no entity binding). | `OrderPlacementTests` (client totals ignored, `total_changed`), `CheckoutQuoteTests` |
| Double submit | `Idempotency-Key` is required; the same key and body returns the same order, the same key with another body is `422 idempotency_key_reused`. Ten parallel requests make one order. | `OrderPlacementTests`; `checkout.page.spec.ts` (a new key only when the request changes) |
| Overselling | Conditional stock `UPDATE` inside one transaction, ascending lock order, so 10 buyers for 1 unit make 1 order and no deadlock. | `OrderPlacementTests`, 20x repetition (see the test report) |
| Webhook (`POST /payments/notifications`) | Anonymous by necessity, therefore: HMAC-SHA256 over timestamp plus raw bytes, constant-time compare, +-300 s window, 8 KB body limit, strict JSON (unknown members refused), event id and transaction id uniqueness, amount and currency must equal the attempt, rate limit 120/min, body never logged. A bad signature is `401` and writes nothing. | `PaymentNotificationSecurityTests` (10) |
| Signing secret | Random, in .NET user secrets (development) or `Payments__GatewaySecret` (anything else); at least 32 characters or the application refuses to start. It is not in any tracked file, report, log, response or screenshot (`git grep` of its value is empty; a test asserts it never appears in a response or log). The e2e run makes a new one per run. | `ConfigurationTests`, `PaymentNotificationSecurityTests`, e2e config |
| Simulator exposure | `Payments:SimulatorEnabled` is false unless a configuration file says otherwise; only `appsettings.Development.json` and the test hosts turn it on; the notification sender accepts a development certificate only when the simulator is on and `PublicBaseUrl` is a loopback address. Disabled, the sim endpoint answers `404`. No card field exists anywhere: the page has no input, and the API has no member for card data. | `PaymentScenarioTests` (disabled simulator), pay page spec ("no card field") |
| Late and duplicate money | A success after cancellation or expiry never reopens the order; it flags a refund. A second charge never changes a Paid order. Refund recording is by an administrator, once, for a flagged charge only. | `PaymentScenarioTests`; reconciliation rules R8, R11 |
| Race between cancel, expiry, payment | One lock on the order's primary key, state re-read under the lock, stock and coupon restored exactly once. A defect found here earlier (lock through the order-number index) was fixed in step 3. | `OrderCancelTests` (20 rounds), reconciliation R4, R5 |
| Immutable history | Order lines, address, seller, coupon code, tax and totals are copied at placement; later catalog or settings changes do not alter an order or its invoice. | `OrderPlacementTests` immutability |
| Rate limiting | Quote 20/min, place order 10/min, payment attempt 10/min, simulate 10/min, webhook 120/min (per user, or per address when anonymous). | `AuthorizationTests`, `CheckoutQuoteTests` and `OrderAndPaymentRateLimitTests` |
| Admin actions | Status, cancel, refund and coupon changes need the administrator policy, are written to the audit log, and status/cancel/coupon changes need the current `rowVersion` (`409 concurrency_conflict` otherwise). | `AdminOrderTests`, `CouponAdminTests` |
| Local e-mail | Written only outside Production, and only through the existing `.eml` file sender (no SMTP, no provider). Queued in the order's own transaction, once per event (unique index), only if the store switched it on. Subject is base64-encoded, the body holds the order number, lines, total, method and a link: no payment reference, signature, token or address. A failing write is retried with back-off and given up after five tries. | `OrderEmailTests` (7) and the e2e `.eml` test |
| Front end | No `innerHTML`; every dynamic string is interpolated and so escaped. Server error text is never shown, only translated codes. The only thing kept in `sessionStorage` is the random idempotency key of a payment attempt (not a secret; removed when the order is paid, failed or unavailable). The access token is still held in memory only. `returnUrl` goes through the existing allow-list. The invoice is printed with `window.print()` from the page; nothing leaves the browser. | code review, `return-url.spec.ts`, browser tests |
| Logging | Money amounts and order numbers may be logged; bodies of notifications, secrets, signatures and e-mail contents are not. | `PaymentNotificationSecurityTests` log assertion |

## Low observations (non-blocking)

| Id | Observation | Why it is acceptable now |
|---|---|---|
| SEC7-01 | The webhook is open to any internet caller that can reach the API, as every real payment webhook is. Its only protection is the signature, the window and the rate limit. | By design (BR-PAY-03). A real provider would add its own IP allow-list; out of scope for the sandbox. |
| SEC7-02 | Coupon codes can be tried one by one at 20 quotes a minute per customer. | Codes are not secrets of high value in this demo; a longer random code and an attempt counter are recorded for the owner's later decision. |
| SEC7-03 | The sandbox payment page keeps the attempt key in `sessionStorage` so that a reload finds the same session. | The key has no authority by itself: the session is reachable only by the signed-in owner. |

Carried over unchanged: SE-001, PF-001 to PF-003, the single `mergeKey` limit of the Stage 06 cart merge, the deferred real-device, non-Chromium and screen-reader tests, native Arabic and Hebrew review, and the earlier admin product-options `[null]` observation. None of them blocks Stage 07.
