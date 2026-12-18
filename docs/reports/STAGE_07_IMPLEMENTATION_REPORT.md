# Stage 07 Implementation Report: Checkout, Orders, Coupons and Payments

Plan: [STAGE_07_PLAN.md](../implementation/STAGE_07_PLAN.md). Test results: [STAGE_07_TEST_REPORT.md](STAGE_07_TEST_REPORT.md). Security: [STAGE_07_SECURITY_REVIEW_REPORT.md](STAGE_07_SECURITY_REVIEW_REPORT.md). Defects: [STAGE_07_DEFECTS.md](STAGE_07_DEFECTS.md). No migration was needed; `ECommerce_Dev` was not touched.

## What was built

**Quote and coupons.** `POST /checkout/quote` prices the customer's cart on the server (lines, delivery, VAT included in prices, coupon). Coupons are percent or fixed, with start and expiry, a minimum subtotal and a total usage limit; the quote names the reason a code was refused (`not_found`, `inactive`, `not_started`, `expired`, `below_minimum`, `used_up`).

**Order placement.** `POST /orders` with an `Idempotency-Key` makes one order from the cart in one transaction: stock taken with a conditional update (ascending variant order, so no deadlock and no overselling), coupon counted, snapshots of lines, address, seller, tax and totals, status history, invoice. The customer's `expectedTotal` is only consent: a different server total answers `409 total_changed` with the new quote. A zero total is allowed and is paid at once. Cash on delivery is Paid when Delivered.

**Lifecycle.** Customer cancel and Admin cancel (before shipment) give stock and coupon back exactly once; unpaid electronic orders expire after 30 minutes (background sweep); Admin moves: Confirmed, Processing, Shipped, Delivered, DeliveryFailed (reason required, voids payment, keeps stock and coupon). Stale `rowVersion` is refused.

**Sandbox payments.** An electronic order starts a payment attempt; a clearly labelled simulator offers six outcomes (success, failure, delayed success, duplicate notification, duplicate charge, timeout) and sends a signed notification to the real webhook (HMAC-SHA256, time window, event and transaction uniqueness, amount and currency checks). Late success after cancellation or expiry never reopens the order and flags `RefundRequired`; an administrator records a simulated refund once. Secret: random, in user secrets, never in a tracked file.

**Front end.** Customer: checkout (address with add dialog, coupon, method, totals, every error state), My Orders list and detail (timeline, payment attempts, cancel when permitted, pay now, `?placed=1` banner), printable demo invoice, sandbox payment page (polling, retry, keep waiting, leave). Administration: Orders (search, filters, paging, detail, allowed moves, cancel, refund-required handling, record refund) and Coupons (list, create, edit, activate or deactivate, usage). English, Arabic and Hebrew, light and dark, phone and desktop.

**Local e-mail.** Order confirmed, shipped, delivered and cancelled are queued in the order's transaction (unique per order and type) and a background service writes them as `.eml` files through the existing development sender (`Email:Folder`, default `App_Data/mail`). Nothing is queued or written in Production, no SMTP, no provider, no payment data in the text. Failures are retried with back-off and given up after five tries.

## Deviations from the plan, and additions

- The conditional stock update was extracted as `IStockWriter` (planned in Stage 05); coupon counting sits behind `ICouponWriter`.
- The quote carries `taxAmount`; coupon `state` values were added (active, scheduled, expired, inactive, exhausted) for the administration list.
- Admin Coupons moved from a later step into step 5, as the owner decided.
- Test-only parameters: the expiry sweep and the e-mail sweep can be limited to a harness's own customers or recipients, because tests share a database. `CartTests` that count all carts use their own database.
- `ApiError` carries the whole problem body (`extras`) so pages can read `quote`, `lines` and `reason`.
- On a phone, Categories and Coupons sit in the More menu so that the tab bar keeps five tabs.
- Coupon start and expiry are whole days in UTC (start of the first day, end of the last day).
- The browser test configuration sets a per-run random gateway secret, enables the simulator, a 2 s simulated delay and wide limits for the order and payment endpoints.
- `tools/reconciliation/reconcile-orders.sql` was added: 24 read-only rules over stock, coupons, money, payments, history, invoices, refunds and e-mail.

## Limits to know

- The sandbox is not a payment provider; there is no card entry anywhere.
- E-mail is files only. Real delivery is on the "Before Deployment" list.
- Response times of the Stage 07 endpoints were not measured (as in Stage 06).
