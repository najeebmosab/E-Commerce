# Stage 07 Plan: Checkout, Orders, Coupons and Payments

**Status: prepared 2026-12-18, not authorised. Nothing is implemented.** It plans the approved [roadmap](IMPLEMENTATION_ROADMAP.md#stage-07--checkout-orders-coupons-simulated-payments) scope. Preparing this plan does not authorise building it (DEC-077).

**Goal:** a signed-in customer buys, pays (Cash on Delivery or the sandbox gateway), cancels and follows an order; an administrator fulfils it; no sequence of requests, retries or races can oversell, double-charge, double-restore or leave stock, coupon use, order and payment disagreeing.

## 1. Recovered state (verified from the repository and the database, 2026-12-18)

| Item | Finding |
|---|---|
| Git | Branch `main`, working tree clean, HEAD `3e56c64` (documents only). Last application revision `a0d0216`: `git diff a0d0216 HEAD -- backend frontend e2e` is empty. No remote. |
| Stages | 01 to 06 closed (DEC-059, 063, 072, 074, 076); Stage 07 not started, no Stage 07 code exists. |
| Database `ECommerce_Dev` (read only) | 150 products, 32 categories, 15 brands, 480 variants, 579 images, 2 users (1 Admin, 1 Customer), 1 cart with 4 lines, **0 addresses, 0 orders, 0 coupons, 0 invoices**, 423 stock movements, 1 migration (`InitialSchema`), 1 settings row (fee 30.00, free threshold 300.00, tax 18.00), `READ_COMMITTED_SNAPSHOT` on. Not modified. |
| Processes | No project API, frontend, test or browser process, nothing listening on 4200 or the API ports. Two `node` processes belong to this session's Playwright MCP tool (not the project's); not touched. |
| Git quirk | "dubious ownership": handled per command with `GIT_CONFIG_COUNT`, global config untouched (handoff rule). |

The customer has no saved address, so checkout testing must add one (the address book exists).

## 2. Scope

In (roadmap Stage 07, acceptance AC-CHK-01–06, AC-ORD-01–07, AC-PAY-01–10, AC-PRC-02–06, AC-INV-03/05/06, AC-USR-06, AC-NFR-06/13):

- **Checkout** (PG-S05): sign-in redirect for guests, Customer only, address selection, flat fee and optional free threshold, 18 % tax-inclusive, server validation of price and stock, coupon, summary, idempotent placement, zero-total path.
- **Coupons**: percent or fixed, active, start and optional end, optional minimum subtotal, optional total limit, one per order, no per-customer limit, redeemed and released with the order.
- **Orders**: place (T1), my orders and detail (PG-S06), cancel (T4), expiry of unpaid electronic orders after 30 minutes (T5), printable demonstration invoice.
- **Payments**: COD (Paid on Delivered); sandbox gateway simulator with success, failure, delay, duplicate notification, duplicate charge, timeout; signed webhook, timestamp window, event-id replay protection (T2, T3).
- **Administration needed to complete the flows** (roadmap names PG-A05 and PG-A07): order list and detail, status change, cancel, refund record (T6, T8), invoice; coupon create, list, edit. See decision D1.

Out: real payment, card data, returns, per-customer coupon limits, several coupons, tax per product, dashboard and settings pages (Stage 08), reports.

## 3. Architecture check

### Database: no migration expected

Everything the transaction strategy needs already exists in `InitialSchema` and in the EF model (entities `Order`, `OrderItem`, `OrderStatusHistory`, `Invoice`, `Coupon`, `CouponRedemption`, `PaymentAttempt`, `PaymentNotification`, `Refund`, `EmailOutboxMessage`, `StoreSettings` are mapped but have no behaviour yet; the `Order` class says "state machine arrives in Stage 07").

| Need | Present |
|---|---|
| Idempotent order | `UQ_Orders_Customer_IdempotencyKey`, `Orders.RequestHash` |
| Order and invoice numbers | `OrderNumberSequence`, `InvoiceNumberSequence`, `UQ_Orders_OrderNumber`, `UQ_Invoices_InvoiceNumber`, `UQ_Invoices_OrderId` |
| Legal states | `CK_Orders_StatusCombination`, `_CodPaidOnDelivery`, `_ElectronicIsPaid`, `_PendingHasDeadline`, `_PaidHasTime`, `_ZeroTotal`, `_StockRestored`, `_GrandTotal`, `_Amounts`, `_Tax`, `_Currency` |
| Concurrency | `Orders.RowVersion`, `Coupons.RowVersion`, `CK_Coupons_RedeemedCount` (`RedeemedCount ≤ UsageLimit`), `UQ_Coupons_Code` (case-insensitive collation) |
| Stock once | `UX_StockMovements_OncePerOrderLine` (order, variant, type), `CK_StockMovements_OrderLink`/`_Sign`, non-negative `InventoryItems.Quantity` |
| Coupon once | `UQ_CouponRedemptions_OrderId`, `ReleasedAtUtc` |
| Payments | `UQ_PaymentNotifications_EventId`, `UX_PaymentAttempts_ClientRequest`, `CK_PaymentAttempts_*`, `UQ_Refunds_PaymentAttemptId`, `IX_Orders_PendingExpiry` |
| E-mail once | `UQ_EmailOutbox_Order_Type` |

**If implementation finds a column or constraint that is genuinely missing, it stops before creating a migration and asks the owner.** None is expected. One thing to verify in step 1 rather than assume: whether a unique index on `PaymentAttempts.ProviderTransactionId` (for "each provider transaction processed once") exists; if not, uniqueness is enforced by T3 under the order lock and by `PaymentNotifications` (event id), which is sufficient and needs no schema change.

### API: all endpoints are already in the contract

[`API_ENDPOINTS.md`](../api/API_ENDPOINTS.md): `POST /checkout/quote`; `POST /orders`; `GET /orders`; `GET /orders/{n}`; `POST /orders/{n}/cancel`; `GET /orders/{n}/invoice`; `POST /orders/{n}/payment-attempts`; `POST /sim-gateway/sessions/{ref}/complete`; `POST /payments/notifications`; `GET /admin/orders`, `GET /admin/orders/{n}`, `POST …/status`, `POST …/cancel`, `POST …/refunds`, `GET …/invoice`; `GET/POST/PUT /admin/coupons`, `GET /admin/coupons/{id}`. Nineteen endpoints, no new route. Each is added to the `AuthorizationTests` matrix, uses the existing rate-limit policy mechanism, and is added to `openapi.yaml` consistency checks.

### Contract details missing (proposals, to be written into the contract when step 1 starts)

| Gap | Proposal |
|---|---|
| `SimulateRequest.scenario` values are not listed | `success`, `failure`, `delayed_success`, `duplicate_notification`, `duplicate_charge`, `timeout` (from [frontend architecture](../architecture/FRONTEND_ARCHITECTURE.md)); delay a fixed 10 s (configurable, 0 in tests) |
| `Coupon.state` values undefined | `active`, `scheduled`, `expired`, `inactive`, `exhausted` (derived on read) |
| What the idempotency `RequestHash` covers | SHA-256 of `addressId`, `paymentMethod`, normalised `couponCode`, `expectedTotal`. Replay is looked up **before** the cart is read, so a replay after the cart was emptied returns the original order |
| `total_changed` body | The new `Quote` (so the client shows it) |
| How the client learns of the payment result | Poll `GET /orders/{n}` (it carries `attempts`); no new endpoint |
| Rounding of percent discount | `round half up(subtotal × pct ÷ 100, 2)`; fixed discount capped at subtotal; tax `round half up(total × rate ÷ (100 + rate), 2)` (AC-PRC-04: 210.00 gives 32.03) |
| Coupon minimum compared with | the subtotal before discount; the free-delivery threshold with the subtotal **after** discount (BR-CHK-03, AC-CHK-03) |

### Configuration, not dependencies

| Item | Note |
|---|---|
| `Payments:GatewaySecret` | The HMAC key is **not** in the user secrets yet (only the connection string and `Auth:SigningKey`). Startup must fail without it ([security architecture](../security/SECURITY_ARCHITECTURE.md#secrets)); a random value is set in .NET user secrets for development and in `ApiFactory` for tests. Needs the owner's nod because it changes the machine's secret store (D3). |
| `Payments:SimulatorEnabled`, `Payments:PublicBaseUrl` | In `appsettings` (no secret): the simulator posts the signed notification to the public webhook over HTTP, so the real verification path is always used. |
| Background services | None exist yet. Add `OrderExpiryService` (60 s, T5) and, if D2 is yes, `EmailOutboxService` (15 s). |

### Dependencies

**None required.** HMAC-SHA256, `BackgroundService`, `HttpClient`, `TimeProvider` and EF Core are in the platform and the current packages. No npm package. Nothing will be installed.

## 4. What is reused

| Existing | Use |
|---|---|
| `CartService`, `CartPricer` (delivery fee and free threshold from `StoreSettings`), `Cart.CanCheckout`, the cart lock | Quote and placement price the cart through the same code; the free-threshold rule moves to "after discount" in one place |
| Address book (`AddressService`, `CustomerAddresses`) | Address selection and the address snapshot; ownership filter by `ICurrentUser` |
| `InventoryService` conditional update | Extracted to `IStockWriter` (named in the transaction strategy and in [Stage 05 notes](../reports/STAGE_05_IMPLEMENTATION_REPORT.md#choices-made-while-building)); adjustment and order placement then share one implementation. Existing inventory tests are the regression net |
| `AuditTrail`, `ICurrentUser`, `TimeProvider`, `Result<T>`, error mapping (`ErrorCodes`), `AdminControllerBase`, `EndpointRateLimit` | Unchanged |
| `IEmailSender` (`.eml` files) | Order e-mails if D2 |
| Frontend `signedInGuard`, return-URL handling (`return-url.ts`), `CartService`, `AuthService`, `FormatService`, the Stage 06 cart page and header count, address dialog | Guest redirect and return to checkout; cart emptied after order |
| Shared UI: `StatusChip`, `Price`, `RadioCards` (payment method, address), `Notice`, `ResultScreen`, `ErrorSummary`, `FieldError`, `ConfirmDialog` (cancel), `DataList` + `Pagination` (orders), `Tabs`, `Skeleton`/`ResourceState`/`EmptyState`/`ErrorState`, `Toast`, `QuantityStepper` (not needed) | Checkout, orders, admin screens; no new component is expected except a payment-timeline list (built from existing parts if possible) |
| Approved prototypes `design/final/pages/checkout.html` (states `payment`, `failed`, `success`, `changed`, `zero`, `guest`, `empty`), `orders.html`, `admin-orders.html`, `admin-coupons.html` | The visual and state specification |

New and small: a `customerGuard` (the frontend has `signedInGuard` and `adminGuard` only; an administrator must not reach checkout), `checkout`, `orders`, `sandbox payment` features, admin `orders` and `coupons` features, translation keys for en, ar, he.

## 5. Sequence

Roadmap rule: four steps, each tested before the next. Each step ends with its tests passing, the existing suites still green, and a local commit. Transaction code is written as the transaction strategy says (lock order: user → cart → order → inventory ascending → coupon; one use case, one transaction; EF execution strategy; no I/O in a transaction).

| # | Step | Backend | Frontend |
|---|---|---|---|
| 1 | **Quote and coupons** | Money calculator (pure, unit-tested); `IStockWriter` extraction; `POST /checkout/quote`; coupon rules and `ICouponWriter` (conditional redeem and release); admin coupons API (create, list, get, update) with audit entries | Admin coupons screen (PG-A07) |
| 2 | **Order placement with COD** | T1 `POST /orders` (user row, cart lock, idempotency, snapshots, stock, redemption, history, movements, invoice for Confirmed, zero-total path, cart emptied); `GET /orders`, `GET /orders/{n}`, invoice endpoint; `customerGuard` | Checkout page (address, coupon, method, review, total-changed, zero total, confirmation); My Orders list and detail; invoice print view |
| 3 | **Cancel, status and expiry** | T4 customer cancel; admin list, detail, status (T6: Processing, Shipped, Delivered with COD → Paid, DeliveryFailed with reason), admin cancel; `OrderExpiryService` (T5) | Cancel dialog; admin orders (PG-A05) |
| 4 | **Electronic payment, refunds, e-mail** | T2 start attempt; `IPaymentGateway` simulator; signed webhook T3 with timestamp window, event id, amount check, late/duplicate handling; T8 refund record; order e-mails (D2) | Sandbox payment screen with scenario buttons (no card fields), polling, failed with retry, admin payment attempts and "mark refunded" |
| 5 | **Closure** | Full suites on one revision; reconciliation script; reports | Screenshots, accessibility, languages |

## 6. Test strategy

Memory-safe, as established: one heavy workload at a time; backend, frontend unit and browser runs in separate foreground batches; **one Playwright worker**; checkpoint file after each batch (`docs/reports/STAGE_07_TEST_REPORT.md` accumulates results); a green batch is not rerun unless the code it covers changed. Destructive and concurrent tests use `ECommerce_Test_*` databases only. `ECommerce_Dev` is not reset or reseeded; browser tests that need orders create their own customers and clean up their own data, as in Stage 06.

### Backend (real SQL Server; concurrency tests repeated 20×, as the roadmap requires)

| Area | Cases |
|---|---|
| Checkout happy path | COD and electronic; snapshots equal the catalog at that moment; cart emptied; history, stock movement per line, invoice, one transaction (AC-CHK-05) |
| Concurrency, oversell | Stock 1, 10 parallel orders → 1 order, 9 `out_of_stock`, stock 0 (AC-INV-05); mixed lines rejected as a whole with no change (AC-INV-06); order vs admin adjustment; order vs cancel; many different customers on shared variants (no deadlock: ascending lock order) |
| Idempotency | Same key twice and 10 in parallel → one order, one deduction; same key different body → `422 idempotency_key_reused`; replay after the cart is empty; missing header → 400 (AC-CHK-06) |
| Failure atomicity | Fault injected after stock, after coupon, before commit → stock, coupon count, order, payment unchanged (AC-NFR-06) |
| Coupons | Percent, fixed, capped at subtotal, delivery not discounted, replacing a coupon, not started, expired, inactive, below minimum, used up, case-insensitive code; last use claimed twice → one wins (AC-PRC-02/03); release on cancel once; Delivery Failed keeps the use; coupon changed between quote and placement |
| Tax, shipping, totals | AC-PRC-04 (210.00 and 32.03), rounding half up, rate change affects only later orders, AC-CHK-03 (299.99 → 30, 300.00 → 0), client totals ignored, price changed → `total_changed` and no order (AC-CHK-04), ILS only |
| Zero total | 100 % coupon with fee 0 under both methods: Confirmed, Paid, no attempt, stock deducted, one invoice of 0.00; client claiming zero for a non-zero order refused (AC-PRC-06); cancelling it → Voided |
| COD | Confirmed/Pending; Delivered → Paid with `PaidAtUtc`; the database refuses COD Paid before delivery |
| Electronic | Start attempt (replay returns same session; refused if Paid, not PendingPayment or expired); success applies once; failure leaves order Pending and retry works (AC-PAY-06); delayed success; timeout leaves `Initiated`; three attempts, one Paid (AC-PAY-09) |
| Webhook security | Bad or missing signature, wrong body byte, timestamp older than 5 minutes or in the future, replayed event id, unknown session, amount or currency mismatch, order of other customer; the body is never logged; no card data anywhere (AC-PAY-05, scan of the database and logs) |
| Duplicates and late | Same success five times → applied once (AC-PAY-04); second success with another transaction id → flagged, order stays Paid (AC-PAY-10); failure after success changes nothing; success after cancel → Cancelled + RefundRequired, stock unchanged (AC-PAY-08); success after expiry window but before the sweep → expiry first, then flagged; notification vs cancel vs expiry in parallel |
| Cancel and expiry | From Pending Payment, Confirmed, Processing; refused from Shipped, Delivered, Delivery Failed (AC-ORD-04); second cancel changes nothing; stock restored exactly once even with cancel and expiry racing 20×; expiry at exactly 30 minutes with a movable clock; sweep handles each order in its own transaction and is safe with two instances; paid order cancelled → RefundRequired |
| State machine | Every row of BR-ORD-02 accepted, every other pair rejected, including from the database's combination check (AC-ORD-01); Delivery Failed: Pending → Voided, Paid → RefundRequired, zero → Voided, no stock change, coupon stays, reason required (AC-ORD-07); stale `rowVersion` → `concurrency_conflict` |
| Ownership and roles | Customer A cannot read, cancel, pay or invoice B's order or attempt (404, AC-USR-06); admin and anonymous refused on customer endpoints and customer on admin; admin cannot place an order; deactivated customer's next order request refused (AC-USR-07); address of another customer refused |
| Immutability | Rename product, change price, tax rate, fee, coupon, store details, address, then the order and invoice are unchanged (AC-ORD-05) |
| Query budget | Order list and detail within the existing per-request command limit (`QueryCountTests`) |
| Database reconciliation | A script run after each concurrency test and at closure: stock = initial + Σ movements; one `OrderPlaced` per line; coupon `RedeemedCount` = redemptions not released; cancelled orders have exactly one restoration; no negative stock; every Paid order has `PaidAtUtc`; Σ applied charges = Σ Paid non-zero electronic orders; no order lacks a history row |

### Frontend unit

Checkout state (guest, empty, total changed, zero total, payment failed, success), idempotency key generation and reuse on retry (a new key only for a changed request), polling stop conditions, guards (guest redirected with return URL, admin refused), money formatting, translation key parity en/ar/he.

### Browser (Chromium, one worker, sequential batches)

E2E-01 to 03, 05, 06 of the roadmap: guest → sign-in → checkout with cart intact; COD order; electronic success, failure then retry, delay, duplicate, interrupted flow; cancel; admin fulfils to Delivered; invoice print; coupon from creation to use. Each flow in en, ar, he; LTR and RTL; light and dark; phone (390) and desktop (1440); 320 px and 200 % text reflow for checkout and order pages; keyboard-only completion of checkout (AC-NFR-09); axe scans with no serious or critical findings; screenshots against the approved prototypes. Double-click on "Place order" produces one order.

### Security (SEC-07 to SEC-14)

Webhook forgery, replay, tampered amount, signature timing (constant-time compare reviewed), IDOR on every `{orderNumber}`, mass assignment (client-sent totals, status, price ignored), rate limits (quote 20/min, order 10/min, payment 10/min, webhook 120/min), simulator disabled returns 404, no secrets or card data in responses, logs or database, error responses carry no stack or SQL.

### Review gate

Roadmap: **independent review of the transaction code against the transaction strategy** before closure.

## 7. Risks

| Risk | Handling |
|---|---|
| Deadlock or lost update between placement, cancel, expiry and webhook | The documented lock order; the order row lock on every change; 20× repeated concurrency tests; the retrying execution strategy re-runs a whole transaction body, which must be repeatable |
| Retry after a deadlock re-runs sequence-number allocation | A skipped order or invoice number is harmless; numbers are unique, not gap-free (to state in the report) |
| Simulator delay or timeout lost on restart | By design (ADR-007): indistinguishable from a gateway that never answered; the expiry sweep ends the order |
| Webhook self-call from the simulator | Uses the public URL and the real signature path; a test hook replaces only the transport, not the verification |
| Largest stage, 8 GB machine | Sequential batches and checkpoints; the stage is five steps with a commit each |
| New translation texts | English complete; Arabic and Hebrew provided but the native review stays deferred (open item) |

## 8. Unresolved decisions for the owner

| # | Question | Recommendation |
|---|---|---|
| D1 | **Admin side inside Stage 07?** Your brief lists customer, coupons and payment. The roadmap also puts admin orders (PG-A05) and admin coupons (PG-A07) here, and they are needed: COD becomes Paid only when an admin marks Delivered, Delivery Failed and refunds are admin actions, and no coupon can be created without the admin API. | Include the admin orders and coupons API **and** screens, as the roadmap says. Customer management, dashboard and settings stay in Stage 08 |
| D2 | **Order e-mails** (confirmed, shipped, delivered, cancelled; roadmap step d, DEC-035; `.eml` files only, no real mail). | Include, as the last step. The outbox table exists; an e-mail failure never fails an order |
| D3 | **Gateway secret.** A random `Payments:GatewaySecret` must be added to this machine's .NET user secrets (development only, never printed or committed). | Approve; it is a local development secret, not a dependency |
| D4 | **Store settings have no admin screen until Stage 08.** Fee 30.00, threshold 300.00 and tax 18 % stay as seeded; tests set other values directly in test databases. | Accept; nothing to build |

Not blocking, decided by the approved documents: payment window 30 minutes, one coupon per order, tax-inclusive 18 %, COD Paid on Delivered, late success → Refund Required, Delivery Failed keeps coupon and stock.

## 9. Open items preserved, not worked on

SE-001, PF-001 to PF-003, deferred native Arabic/Hebrew review, deferred real-device, non-Chromium and screen-reader checks, the single merge key per cart, and the unverified `[null]` product-options observation. Only one that blocks Stage 07 would be touched, with a note here. None is expected to. (The cart's `[null]` hardening was already done in Stage 06; the product-options one is in the admin catalog and does not touch checkout.)

## 10. Ready to start?

**Yes, after the owner approves this plan and answers D1 to D3.** No migration, no dependency, no contract change beyond the detail proposals in section 3. First task on authorisation: Stage 07, step 1, the money calculator and `POST /checkout/quote` with their tests.
