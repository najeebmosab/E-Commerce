# Customer purchasing journey

From first visit to a delivered order, in the order a customer meets it. All prices are in Israeli shekels (₪) and include tax.

## 1. Browse the storefront

The home page leads with the shop's message, the eight top-level categories and the newest products. Guests can browse everything; they only sign in to check out.

[![Home page](../screenshots/storefront/home-en-light-1440.webp)](../screenshots/storefront/home-en-light-1440.webp)

## 2. Search, filter and sort

Search finds products by name. The catalog filters by category, brand, price range and "in stock only", and sorts by newest or price. On a phone the filters open as a sheet.

| Search | Sorted by price | One category | Filters on a phone |
|---|---|---|---|
| [![Search](../screenshots/storefront/catalog-search-en-light-1440.webp)](../screenshots/storefront/catalog-search-en-light-1440.webp) | [![Sort](../screenshots/storefront/catalog-sort-price-en-light-1440.webp)](../screenshots/storefront/catalog-sort-price-en-light-1440.webp) | [![Category](../screenshots/storefront/catalog-category-en-light-1440.webp)](../screenshots/storefront/catalog-category-en-light-1440.webp) | [![Filters](../screenshots/storefront/catalog-filters-en-light-390.webp)](../screenshots/storefront/catalog-filters-en-light-390.webp) |

## 3. Open a product, pick a variant, add to cart

A product page shows a picture gallery, the price, option choosers (for example colour and size), stock status and a quantity. A variant that is out of stock cannot be added. Adding to the cart **does not reserve** stock; stock is taken when the order is placed.

[![Product page](../screenshots/storefront/product-en-light-1440.webp)](../screenshots/storefront/product-en-light-1440.webp)

## 4. The cart

A guest's cart lives in the browser and follows the visitor; at sign-in it is merged into the account's cart (same variant: quantities add up, capped at stock and at the maximum per line; unavailable variants are skipped and reported). The cart always shows current prices; a line that is no longer available is flagged and blocks checkout until fixed.

[![Cart](../screenshots/storefront/cart-en-light-1440.webp)](../screenshots/storefront/cart-en-light-1440.webp)

## 5. Apply a coupon and check out

Checkout asks for a shipping address (or uses a saved one), a payment method (cash on delivery or sandbox electronic payment) and an optional coupon code. The server prices the order: subtotal, discount, delivery fee (a flat fee, free from a threshold upward, both set in [settings](REPORTING_AND_ACTIVITY.md)), the tax portion and the total. Rules for coupons are in [Coupons and discounts](COUPONS_AND_DISCOUNTS.md).

[![Checkout](../screenshots/storefront/checkout-en-light-1440.webp)](../screenshots/storefront/checkout-en-light-1440.webp)

## 6. Pay (sandbox)

- **Cash on delivery:** the order is *Confirmed* at once and the payment stays *Pending* until delivery.
- **Electronic (sandbox):** the order starts as *Pending payment* with a **30-minute** window. The customer is sent to the sandbox page and chooses an outcome (success, failure, delayed, duplicate notification, duplicate charge, timeout). The simulator then sends a **signed notification** to the server, which verifies signature, time, amount and currency before marking the order paid. A failed attempt can be retried inside the window; after it, a background job cancels the order and returns the stock.

No card number is ever entered or stored.

## 7. Order confirmation and tracking

The order page shows its status and payment status, items, totals, address and a **progress timeline** (confirmed, processing, shipped, delivered), each with the date. The order list shows all of a customer's orders.

| Order list | Delivered order, with coupon | Shipped | Processing |
|---|---|---|---|
| [![Orders](../screenshots/account/orders-en-light-1440.webp)](../screenshots/account/orders-en-light-1440.webp) | [![Delivered](../screenshots/account/order-delivered-en-light-1440.webp)](../screenshots/account/order-delivered-en-light-1440.webp) | [![Shipped](../screenshots/account/order-shipped-en-light-1440.webp)](../screenshots/account/order-shipped-en-light-1440.webp) | [![Processing](../screenshots/account/order-processing-en-light-1440.webp)](../screenshots/account/order-processing-en-light-1440.webp) |

Confirmation, shipping, delivery and cancellation each queue an e-mail in the customer's language when the matching switch in settings is on (in this demo, written to a file; none is ever sent).

## 8. The invoice

When an order is confirmed the application creates one invoice with a sequential number, from the order's own snapshot (so later price changes never alter it). It is a **demonstration invoice without legal tax validity**. If the order is cancelled, its invoice is marked cancelled.

[![Invoice](../screenshots/account/invoice-en-light-1440.webp)](../screenshots/account/invoice-en-light-1440.webp)

## 9. Receiving the order

When an administrator marks the order delivered, the payment of a cash-on-delivery order becomes *Paid*. If delivery fails, the order shows *Delivery failed*; see [Cancellations, refunds and authorization](CANCELLATIONS_REFUNDS_AUTHORIZATION.md).

## In other languages and themes

The same journey in Arabic and Hebrew (mirrored right-to-left), dark theme and on phones: [Visual showcase](../visual-showcase/README.md).
