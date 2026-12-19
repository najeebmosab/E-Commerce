# API Endpoints

Generated from [tools/api_spec.py](tools/api_spec.py). Edit that file, not this one. Full schemas are in [openapi.yaml](openapi.yaml); conventions in [API_ARCHITECTURE.md](API_ARCHITECTURE.md); error codes in [API_ERROR_CONTRACT.md](API_ERROR_CONTRACT.md).

**77 endpoints.** Base path `/api/v1`. Every endpoint can also answer `429 rate_limited` and `500 internal_error`; authenticated ones `401`; role-restricted ones `403 forbidden`. These are not repeated below.

## Summary

| Group | Endpoints |
|---|---|
| Store and catalog | 7 |
| Authentication | 6 |
| My account | 8 |
| Cart | 6 |
| Checkout and orders | 6 |
| Payments (sandbox) | 3 |
| Admin: dashboard | 2 |
| Admin: products and brands | 15 |
| Admin: categories | 4 |
| Admin: inventory | 3 |
| Admin: orders | 6 |
| Admin: customers | 4 |
| Admin: coupons | 4 |
| Admin: settings and activity | 3 |

## Store and catalog

### `GET /store` (getStoreInfo)

Store name, contact details and delivery and tax figures.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Response | 200, `StoreInfo`: `name`, `contactEmail`, `contactPhone`, `address`, `deliveryFee`, `freeDeliveryThreshold`?, `taxRate` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-SET-01, BR-SET-03 / FR-SET-01 |

### `GET /categories` (listCategories)

Two-level category tree with published product counts.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Response | 200, `CategoryList`: `items` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-02 / FR-CAT-03 |

### `GET /brands` (listBrands)

Brands that have published products.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Response | 200, `BrandList`: `items` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CAT-02 |

### `GET /products` (listProducts)

Search, filter, sort and page published products.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Query | `q` (name contains; up to 100 characters); `category` (slug; a main category includes its children); `brandId` (repeatable); `minPrice`; `maxPrice`; `inStock`; `sort` (default newest); `page` (1-based, default 1); `pageSize` (default 20; capped at 100 (48 on the storefront)) |
| Response | 200, `ProductPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages` |
| Validation | minPrice <= maxPrice; unknown sort rejected |
| Errors | 400 `validation_failed` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-01, BR-CAT-07 / FR-CAT-08, FR-CAT-01, FR-CAT-09, FR-PRC-01 |

### `GET /products/{slug}` (getProduct)

One published product with variants, availability and images.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Response | 200, `ProductDetail`: `id`, `slug`, `name`, `description`?, `categoryId`, `brandName`?, `options`, `variants`, `images` |
| Validation | Draft and archived products are 404 |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-01, BR-CAT-03 / FR-CAT-04, FR-CAT-06, FR-CAT-07 |

### `GET /media/{storageKey}` (getImage)

An uploaded image (WebP), long-lived cache.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Query | `w` (320, 480 or 800; left out for the stored picture) |
| Response | 200, `binary` |
| Validation | storageKey must match the server's name format; no path segments. w serves a narrower copy, never a wider one; any other w is 404 |
| Errors | 404 `not_found` |
| Rate limit | 1200 / minute per IP, counted apart from the other limits |
| Rules / requirements | BR-CAT-05 / FR-CAT-06 |

### `GET /health` (getHealth)

Liveness and database reachability. No details.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Response | 200, `Health`: `status` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / NFR-18 |

## Authentication

### `POST /auth/register` (register)

Create a Customer account and sign in.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Request `RegisterRequest` | `fullName`, `email`, `password`, `language`? |
| Response | 201, `AuthResult`: `accessToken`, `accessTokenExpiresAt`, `user` |
| Validation | Password 8-128 characters; a role field is not accepted |
| Errors | 400 `validation_failed`, 409 `duplicate_email`, 403 `csrf_rejected` |
| Rate limit | 5 / hour per IP |
| Rules / requirements | BR-USR-01, BR-USR-03 / FR-USR-01, FR-USR-05, NFR-04 |

### `POST /auth/login` (login)

Sign in; sets the refresh cookie.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Request `LoginRequest` | `email`, `password` |
| Response | 200, `AuthResult`: `accessToken`, `accessTokenExpiresAt`, `user` |
| Errors | 400 `validation_failed`, 401 `invalid_credentials`, 403 `account_deactivated`, 403 `csrf_rejected` |
| Rate limit | 5 / minute per IP and e-mail |
| Rules / requirements | BR-USR-01 / FR-USR-01, FR-USR-05, NFR-04 |

### `POST /auth/refresh` (refreshSession)

Rotate the refresh token and get a new access token.

| | |
|---|---|
| Authentication / role | Refresh cookie + `X-CSRF` |
| Ownership | - |
| Response | 200, `AuthResult`: `accessToken`, `accessTokenExpiresAt`, `user` |
| Errors | 401 `session_expired`, 409 `refresh_superseded`, 403 `csrf_rejected` |
| Rate limit | 30 / minute per IP |
| Rules / requirements | BR-USR-05 / NFR-04 |

### `POST /auth/logout` (logout)

Revoke this session and clear the cookie. Succeeds even if already signed out.

| | |
|---|---|
| Authentication / role | Refresh cookie + `X-CSRF` |
| Ownership | - |
| Response | 204, no body |
| Errors | 403 `csrf_rejected` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / NFR-04 |

### `POST /auth/forgot-password` (forgotPassword)

E-mail a reset link if the account exists.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Request `ForgotPasswordRequest` | `email`, `language`? |
| Response | 202, no body |
| Validation | Same response and similar timing for unknown e-mails |
| Errors | 400 `validation_failed` |
| Rate limit | 3 / 15 minutes per IP and e-mail |
| Rules / requirements | BR-USR-02 / FR-USR-02 |

### `POST /auth/reset-password` (resetPassword)

Set a new password with the e-mailed token; ends all sessions.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Request `ResetPasswordRequest` | `email`, `token`, `newPassword` |
| Response | 204, no body |
| Errors | 400 `validation_failed`, 422 `reset_token_invalid` |
| Rate limit | 3 / 15 minutes per IP and e-mail |
| Rules / requirements | BR-USR-02 / FR-USR-02 |

## My account

### `GET /me` (getMe)

The signed-in user.

| | |
|---|---|
| Authentication / role | Bearer, any role |
| Ownership | Self |
| Response | 200, `Me`: `id`, `fullName`, `email`, `phone`?, `role`, `language` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-USR-03 |

### `PUT /me` (updateMe)

Change name, phone and language. E-mail and role cannot be changed.

| | |
|---|---|
| Authentication / role | Bearer, any role |
| Ownership | Self |
| Request `UpdateMeRequest` | `fullName`, `phone`?, `language` |
| Response | 200, `Me`: `id`, `fullName`, `email`, `phone`?, `role`, `language` |
| Errors | 400 `validation_failed` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-L10N-01 / FR-USR-03, NFR-11 |

### `POST /me/password` (changePassword)

Change password; ends other sessions.

| | |
|---|---|
| Authentication / role | Bearer, any role |
| Ownership | Self |
| Request `ChangePasswordRequest` | `currentPassword`, `newPassword` |
| Response | 204, no body |
| Errors | 400 `validation_failed`, 422 `password_incorrect` |
| Rate limit | 3 / 15 minutes per IP and e-mail |
| Rules / requirements | - / FR-USR-03, NFR-04 |

### `GET /me/addresses` (listAddresses)

My address book.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Response | 200, `AddressList`: `items` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-USR-03, FR-CHK-02 |

### `POST /me/addresses` (createAddress)

Add an address (at most 10).

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Request `AddressInput` | `label`, `recipientName`, `phone`, `city`, `street`, `building`, `postalCode`?, `notes`?, `isDefault`? |
| Response | 201, `Address`: `id`, `label`, `recipientName`, `phone`, `city`, `street`, `building`, `postalCode`?, `notes`?, `isDefault` |
| Errors | 400 `validation_failed` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CHK-02 / FR-USR-03, FR-CHK-02 |

### `PUT /me/addresses/{addressId}` (updateAddress)

Edit an address.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Request `AddressInput` | `label`, `recipientName`, `phone`, `city`, `street`, `building`, `postalCode`?, `notes`?, `isDefault`? |
| Response | 200, `Address`: `id`, `label`, `recipientName`, `phone`, `city`, `street`, `building`, `postalCode`?, `notes`?, `isDefault` |
| Errors | 400 `validation_failed`, 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-USR-04 / FR-USR-03, FR-USR-06 |

### `DELETE /me/addresses/{addressId}` (deleteAddress)

Delete an address. Past orders keep their copy.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Response | 204, no body |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-ORD-05 / FR-USR-03 |

### `PUT /me/addresses/{addressId}/default` (setDefaultAddress)

Make this the default address.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Response | 204, no body |
| Errors | 404 `not_found` |
| Idempotency | Naturally idempotent |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-USR-03 |

## Cart

### `POST /cart/preview` (previewGuestCart)

Price and check the lines of a browser-held guest cart. Stores nothing.

| | |
|---|---|
| Authentication / role | None |
| Ownership | - |
| Request `GuestCartRequest` | `items` |
| Response | 200, `Cart`: `lines`, `subtotal`, `deliveryFee`, `freeDeliveryRemaining`?, `total`, `canCheckout` |
| Validation | At most 50 lines; prices sent by the client are not accepted |
| Errors | 400 `validation_failed` |
| Rate limit | 60 / minute per IP |
| Rules / requirements | BR-CART-01, BR-CART-02, BR-CART-04 / FR-CART-01, FR-CART-02, FR-CART-05, FR-CHK-05 |

### `GET /cart` (getCart)

My cart with current prices and any problems.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Self |
| Response | 200, `Cart`: `lines`, `subtotal`, `deliveryFee`, `freeDeliveryRemaining`?, `total`, `canCheckout` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CART-01, BR-CART-04 / FR-CART-04, FR-CART-05 |

### `POST /cart/items` (addCartItem)

Add a variant; adds to the existing line.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Self |
| Request `CartItemInput` | `variantId`, `quantity` |
| Response | 200, `Cart`: `lines`, `subtotal`, `deliveryFee`, `freeDeliveryRemaining`?, `total`, `canCheckout` |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `quantity_exceeds_stock`, 409 `cart_item_unavailable` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CART-02 / FR-CART-02, FR-CART-05 |

### `PUT /cart/items/{variantId}` (setCartItemQuantity)

Set a line's quantity; also accepts the current price as seen.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Self |
| Request `CartQuantityInput` | `quantity` |
| Response | 200, `Cart`: `lines`, `subtotal`, `deliveryFee`, `freeDeliveryRemaining`?, `total`, `canCheckout` |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `quantity_exceeds_stock` |
| Idempotency | Naturally idempotent |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CART-02 / FR-CART-02 |

### `DELETE /cart/items/{variantId}` (removeCartItem)

Remove a line.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Self |
| Response | 200, `Cart`: `lines`, `subtotal`, `deliveryFee`, `freeDeliveryRemaining`?, `total`, `canCheckout` |
| Idempotency | Naturally idempotent |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CART-02 |

### `POST /cart/merge` (mergeGuestCart)

Merge the guest cart after sign-in.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Self |
| Request `CartMergeRequest` | `mergeKey`, `items` |
| Response | 200, `CartMergeResult`: `cart`, `adjustments` |
| Errors | 400 `validation_failed` |
| Idempotency | `mergeKey`: a repeat returns the cart unchanged |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CART-03 / FR-CART-03 |

## Checkout and orders

### `POST /checkout/quote` (getQuote)

Server-calculated totals for my cart, with an optional coupon.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Self |
| Request `QuoteRequest` | `couponCode`? |
| Response | 200, `Quote`: `lines`, `subtotal`, `discount`, `couponCode`?, `deliveryFee`, `total`, `taxRate`, `taxAmount`, `taxIncluded`, `paymentRequired` |
| Errors | 409 `cart_empty`, 409 `cart_item_unavailable`, 422 `coupon_invalid` |
| Rate limit | 20 / minute per user |
| Rules / requirements | BR-PRC-02, BR-PRC-04, BR-PRC-06, BR-CHK-03 / FR-CHK-04, FR-CHK-05, FR-CHK-03, FR-PRC-03, FR-PRC-04 |

### `POST /orders` (placeOrder)

Place an order from my cart (transaction T1).

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Self; the address must be mine |
| Request `PlaceOrderRequest` | `addressId`, `paymentMethod`, `couponCode`?, `expectedTotal` |
| Response | 201, `Order`: `orderNumber`, `status`, `paymentStatus`, `paymentMethod`, `placedAt`, `paymentExpiresAt`?, `lines`, `subtotal`, `discount`, `couponCode`?, `deliveryFee`, `total`, `taxRate`, `taxIncluded`, `address`, `attempts`, `timeline`, `canCancel`, `canPay`, `hasInvoice` |
| Errors | 400 `validation_failed`, 400 `idempotency_key_required`, 422 `idempotency_key_reused`, 404 `not_found`, 409 `cart_empty`, 409 `cart_item_unavailable`, 409 `out_of_stock`, 409 `total_changed`, 409 `coupon_unavailable`, 422 `coupon_invalid` |
| Idempotency | Required `Idempotency-Key` header; a replay returns the same order with 200 |
| Rate limit | 10 / minute per user |
| Rules / requirements | BR-CHK-01..05, BR-INV-02, BR-INV-03, BR-PRC-02, BR-PRC-05 / FR-CHK-01, FR-CHK-02, FR-CHK-05, FR-CHK-06, FR-CHK-07, FR-INV-05, FR-PAY-01, FR-PAY-02, NFR-06 |

### `GET /orders` (listMyOrders)

My orders, newest first.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Query | `page` (1-based, default 1); `pageSize` (default 20; capped at 100 (48 on the storefront)) |
| Response | 200, `OrderPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-USR-04 / FR-ORD-02 |

### `GET /orders/{orderNumber}` (getMyOrder)

One of my orders.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Response | 200, `Order`: `orderNumber`, `status`, `paymentStatus`, `paymentMethod`, `placedAt`, `paymentExpiresAt`?, `lines`, `subtotal`, `discount`, `couponCode`?, `deliveryFee`, `total`, `taxRate`, `taxIncluded`, `address`, `attempts`, `timeline`, `canCancel`, `canPay`, `hasInvoice` |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-ORD-05, BR-USR-04 / FR-ORD-02, FR-ORD-04, FR-PAY-03, FR-USR-06, FR-ORD-01 |

### `POST /orders/{orderNumber}/cancel` (cancelMyOrder)

Cancel before shipment (transaction T4).

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Response | 200, `Order`: `orderNumber`, `status`, `paymentStatus`, `paymentMethod`, `placedAt`, `paymentExpiresAt`?, `lines`, `subtotal`, `discount`, `couponCode`?, `deliveryFee`, `total`, `taxRate`, `taxIncluded`, `address`, `attempts`, `timeline`, `canCancel`, `canPay`, `hasInvoice` |
| Errors | 404 `not_found`, 409 `invalid_transition` |
| Idempotency | Cancelling a cancelled order returns it unchanged |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-ORD-03, BR-ORD-04 / FR-ORD-03, NFR-06 |

### `GET /orders/{orderNumber}/invoice` (getMyInvoice)

Data for the printable demonstration invoice.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Response | 200, `Invoice`: `invoiceNumber`, `issuedAt`, `cancelledAt`?, `sellerName`, `sellerEmail`, `sellerPhone`, `sellerAddress`, `customerName`, `customerEmail`, `order`, `isDemonstration` |
| Validation | 404 until the order has been Confirmed |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-PRC-07 / FR-PRC-05 |

## Payments (sandbox)

### `POST /orders/{orderNumber}/payment-attempts` (startPayment)

Start a payment attempt and get a sandbox session (T2).

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | Only the caller's own record; otherwise 404 |
| Response | 201, `PaymentSession`: `sessionReference`, `amount`, `currency`, `expiresAt` |
| Errors | 400 `idempotency_key_required`, 404 `not_found`, 409 `order_not_payable` |
| Idempotency | Required `Idempotency-Key`; a replay returns the same session |
| Rate limit | 10 / minute per user |
| Rules / requirements | BR-PAY-04, BR-PAY-05, BR-PAY-08 / FR-PAY-02, FR-PAY-04, FR-PAY-06 |

### `POST /sim-gateway/sessions/{sessionReference}/complete` (simulatePayment)

Sandbox screen: choose how the simulated gateway behaves. The gateway then sends a signed notification itself.

| | |
|---|---|
| Authentication / role | Bearer, Customer |
| Ownership | The session's order must be mine |
| Request `SimulateRequest` | `scenario` |
| Response | 202, `SimulateAccepted`: `scenario`, `notificationDelaySeconds`? |
| Validation | Available only when the simulator is enabled; never accepts card data |
| Errors | 400 `validation_failed`, 404 `not_found` |
| Rate limit | 10 / minute per user |
| Rules / requirements | BR-PAY-07 / FR-PAY-02, FR-PAY-05 |

### `POST /payments/notifications` (receivePaymentNotification)

Gateway callback (T3). The only way a payment result enters the system.

| | |
|---|---|
| Authentication / role | HMAC signature |
| Ownership | Authenticated by HMAC signature |
| Request `PaymentNotification` | `eventId`, `sessionReference`, `transactionId`, `outcome`, `amount`, `currency`, `occurredAt` |
| Response | 200, `NotificationAck`: `received` |
| Errors | 401 `invalid_signature`, 400 `validation_failed` |
| Idempotency | `eventId`: repeats are acknowledged and ignored |
| Rate limit | 120 / minute per IP |
| Rules / requirements | BR-PAY-03..06, BR-PAY-08 / FR-PAY-02, FR-PAY-03, FR-PAY-04, FR-PAY-06 |

## Admin: dashboard

### `GET /admin/dashboard` (getDashboard)

Totals for all time (gross collected revenue, recorded refunds, net revenue; decision D1), orders with a refund owed (including duplicate charges), the 10 latest orders, the 10 emptiest low-stock variants (the inventory page's own rule and query), the 5 best sellers (paid orders that are not cancelled, by units).

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `DashboardSummary`: `grossRevenue`, `refundedAmount`, `netRevenue`, `totalOrders`, `totalCustomers`, `ordersNeedingRefund`, `recentOrders`, `lowStock`, `bestSellers` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-DSH-01, BR-DSH-02, BR-INV-06, BR-PAY-06 / FR-DSH-01, FR-DSH-02, FR-DSH-03, FR-DSH-04, FR-DSH-05, FR-DSH-06, FR-INV-04 |

### `GET /admin/dashboard/sales` (getSalesSeries)

Daily collected revenue, refunds, net revenue and orders placed, in Asia/Jerusalem days (revenue by collection date, refunds by the date they are recorded).

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Query | `days`: `7` (default) or `30`; any other value is 400. The last day is today in Asia/Jerusalem; days without activity are present with zeros. `date` is `yyyy-MM-dd` |
| Response | 200, `SalesSeries`: `days`, `grossRevenue`, `refundedAmount`, `netRevenue`, `orderCount` |
| Errors | 400 `validation_failed` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-DSH-01, BR-DSH-02 / FR-DSH-07 |

## Admin: products and brands

### `GET /admin/products` (adminListProducts)

All products with search by name or SKU and status filter.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Query | `q` (name or SKU); `status`; `page` (1-based, default 1); `pageSize` (default 20; capped at 100 (48 on the storefront)) |
| Response | 200, `AdminProductPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages`, `statusCounts` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-07 / FR-CAT-01, FR-CAT-08 |

### `GET /admin/products/{productId}` (adminGetProduct)

One product with all translations, variants and images.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `AdminProduct`: `id`, `slug`, `status`, `name`, `description`, `categoryId`, `brandId`?, `options`, `variants`, `images`, `rowVersion` |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CAT-01 |

### `POST /admin/products` (adminCreateProduct)

Create a draft product.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `ProductInput` | `name`, `description`?, `categoryId`, `brandId`?, `rowVersion`? |
| Response | 201, `AdminProduct`: `id`, `slug`, `status`, `name`, `description`, `categoryId`, `brandId`?, `options`, `variants`, `images`, `rowVersion` |
| Validation | English name and an existing category required |
| Errors | 400 `validation_failed` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-01, BR-L10N-01 / FR-CAT-01, FR-CAT-02, FR-CAT-09, NFR-11 |

### `PUT /admin/products/{productId}` (adminUpdateProduct)

Edit names, descriptions, category and brand.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `ProductInput` | `name`, `description`?, `categoryId`, `brandId`?, `rowVersion`? |
| Response | 200, `AdminProduct`: `id`, `slug`, `status`, `name`, `description`, `categoryId`, `brandId`?, `options`, `variants`, `images`, `rowVersion` |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `concurrency_conflict` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-L10N-01 / FR-CAT-01, FR-CAT-02 |

### `POST /admin/products/{productId}/status` (adminSetProductStatus)

Publish, unpublish or archive.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `ProductStatusRequest` | `status`, `rowVersion` |
| Response | 200, `AdminProduct`: `id`, `slug`, `status`, `name`, `description`, `categoryId`, `brandId`?, `options`, `variants`, `images`, `rowVersion` |
| Errors | 404 `not_found`, 409 `invalid_transition`, 422 `publish_requirements_not_met`, 409 `concurrency_conflict` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-01, BR-CAT-08 / FR-CAT-09 |

### `PUT /admin/products/{productId}/options` (adminSetOptions)

Define up to two options and their values.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `OptionsInput` | `options`, `rowVersion` |
| Response | 200, `AdminProduct`: `id`, `slug`, `status`, `name`, `description`, `categoryId`, `brandId`?, `options`, `variants`, `images`, `rowVersion` |
| Validation | At most 2 options; a value used by a variant cannot be removed |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `in_use`, 409 `concurrency_conflict` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-03 / FR-CAT-04 |

### `POST /admin/products/{productId}/variants` (adminCreateVariant)

Add a variant with its SKU, price and opening stock.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `VariantCreate` | `sku`, `price`, `optionValueIds`, `initialStock` |
| Response | 201, `AdminVariant`: `id`, `sku`, `price`, `isActive`, `optionValueIds`, `stock`, `rowVersion` |
| Validation | Price > 0, two decimals; one value per defined option; initialStock >= 0 |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `duplicate_sku` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-03, BR-CAT-04, BR-PRC-01 / FR-CAT-04, FR-CAT-05, FR-CAT-07, FR-INV-01, FR-PRC-01 |

### `PUT /admin/products/{productId}/variants/{variantId}` (adminUpdateVariant)

Change SKU, price or active flag. Stock is changed only through inventory.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `VariantUpdate` | `sku`, `price`, `isActive`, `rowVersion` |
| Response | 200, `AdminVariant`: `id`, `sku`, `price`, `isActive`, `optionValueIds`, `stock`, `rowVersion` |
| Validation | The last active variant of a published product cannot be deactivated |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `duplicate_sku`, 422 `publish_requirements_not_met`, 409 `concurrency_conflict` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-04, BR-CAT-08 / FR-CAT-05, FR-CAT-07, FR-PRC-01 |

### `POST /admin/products/{productId}/images` (adminUploadImage)

Upload an image with alternative text.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `ImageUpload` | `file`, `altEn`, `altAr`?, `altHe`?, `optionValueId`? |
| Response | 201, `AdminImage`: `id`, `url`, `alt`, `optionValueId`?, `isPrimary`, `sortOrder` |
| Validation | JPEG/PNG/WebP, up to 5 MB and 25 megapixels, at most 8 images per product |
| Errors | 400 `validation_failed`, 404 `not_found`, 413 `file_too_large`, 415 `unsupported_media_type`, 422 `invalid_image` |
| Rate limit | 20 / minute per user |
| Rules / requirements | BR-CAT-05 / FR-CAT-06, NFR-07 |

### `PUT /admin/products/{productId}/images/{imageId}` (adminUpdateImage)

Edit alternative text, order, option value or primary flag.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `ImageUpdate` | `alt`, `optionValueId`?, `isPrimary`, `sortOrder` |
| Response | 200, `AdminImage`: `id`, `url`, `alt`, `optionValueId`?, `isPrimary`, `sortOrder` |
| Errors | 400 `validation_failed`, 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CAT-06 |

### `DELETE /admin/products/{productId}/images/{imageId}` (adminDeleteImage)

Remove an image.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 204, no body |
| Validation | The last image of a published product cannot be removed |
| Errors | 404 `not_found`, 422 `publish_requirements_not_met` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CAT-06 |

### `GET /admin/brands` (adminListBrands)

All brands with product counts.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `AdminBrandList`: `items` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CAT-02 |

### `POST /admin/brands` (adminCreateBrand)

Add a brand.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `BrandInput` | `name`, `rowVersion`? |
| Response | 201, `AdminBrand`: `id`, `name`, `productCount`, `rowVersion` |
| Errors | 400 `validation_failed`, 409 `duplicate_name` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CAT-02 |

### `PUT /admin/brands/{brandId}` (adminUpdateBrand)

Rename a brand.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `BrandInput` | `name`, `rowVersion`? |
| Response | 200, `AdminBrand`: `id`, `name`, `productCount`, `rowVersion` |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `duplicate_name`, 409 `concurrency_conflict` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CAT-02 |

### `DELETE /admin/brands/{brandId}` (adminDeleteBrand)

Delete an unused brand.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 204, no body |
| Errors | 404 `not_found`, 409 `in_use` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-06 / FR-CAT-02 |

## Admin: categories

### `GET /admin/categories` (adminListCategories)

All categories with counts.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `AdminCategoryList`: `items` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-CAT-03 |

### `POST /admin/categories` (adminCreateCategory)

Create a main category or subcategory.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `CategoryInput` | `name`, `parentId`?, `sortOrder`?, `rowVersion`? |
| Response | 201, `AdminCategory`: `id`, `parentId`?, `name`, `sortOrder`, `productCount`, `childCount`, `rowVersion` |
| Validation | English name required; unique among siblings |
| Errors | 400 `validation_failed`, 422 `category_depth_exceeded`, 409 `duplicate_name` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-02 / FR-CAT-03 |

### `PUT /admin/categories/{categoryId}` (adminUpdateCategory)

Rename, reorder or move a category.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `CategoryInput` | `name`, `parentId`?, `sortOrder`?, `rowVersion`? |
| Response | 200, `AdminCategory`: `id`, `parentId`?, `name`, `sortOrder`, `productCount`, `childCount`, `rowVersion` |
| Validation | A category with children cannot become a child |
| Errors | 400 `validation_failed`, 404 `not_found`, 422 `category_depth_exceeded`, 409 `duplicate_name`, 409 `concurrency_conflict` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-02 / FR-CAT-03 |

### `DELETE /admin/categories/{categoryId}` (adminDeleteCategory)

Delete a category with no products or children.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 204, no body |
| Errors | 404 `not_found`, 409 `in_use` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-CAT-06 / FR-CAT-03 |

## Admin: inventory

### `GET /admin/inventory` (adminListInventory)

Stock per variant.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Query | `q` (name or SKU); `filter` (default all); `page` (1-based, default 1); `pageSize` (default 20; capped at 100 (48 on the storefront)) |
| Response | 200, `InventoryPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages`, `lowStockThreshold`, `counts` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-INV-01, BR-INV-06 / FR-INV-01, FR-INV-04 |

### `POST /admin/inventory/{variantId}/adjustments` (adminAdjustStock)

Add or remove stock with a reason (T7).

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `AdjustmentRequest` | `quantityChange`, `note`, `clientRequestId` |
| Response | 201, `Movement`: `id`, `type`, `quantityChange`, `quantityAfter`, `orderNumber`?, `actorName`?, `note`?, `createdAt` |
| Validation | quantityChange != 0; note required |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `insufficient_stock`, 422 `idempotency_key_reused` |
| Idempotency | `clientRequestId`: the same request again returns the first movement; a different one with the same value is refused |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-INV-05 / FR-INV-02, FR-INV-03 |

### `GET /admin/inventory/{variantId}/movements` (adminListMovements)

Stock history of a variant.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Query | `page` (1-based, default 1); `pageSize` (default 20; capped at 100 (48 on the storefront)) |
| Response | 200, `MovementPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages` |
| Errors | 404 `not_found` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-INV-05 / FR-INV-03 |

## Admin: orders

### `GET /admin/orders` (adminListOrders)

All orders with filters.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Query | `q` (order number, customer name or e-mail); `status`; `paymentStatus`; `needsRefund` (orders with a flagged charge not yet refunded, whatever their payment status); `customerId`; `page` (1-based, default 1); `pageSize` (default 20; capped at 100 (48 on the storefront)) |
| Response | 200, `AdminOrderPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-ORD-05, FR-USR-04 |

### `GET /admin/orders/{orderNumber}` (adminGetOrder)

Order with attempts, history and allowed actions.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `AdminOrder`: `order`, `customerId`, `customerName`, `customerEmail`, `attempts`, `history`, `allowedStatuses`, `rowVersion` |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-PAY-08 / FR-ORD-05, FR-PAY-03, FR-PAY-06 |

### `POST /admin/orders/{orderNumber}/status` (adminSetOrderStatus)

Processing, Shipped, Delivered or Delivery failed (T6).

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `OrderStatusRequest` | `status`, `reason`?, `rowVersion` |
| Response | 200, `AdminOrder`: `order`, `customerId`, `customerName`, `customerEmail`, `attempts`, `history`, `allowedStatuses`, `rowVersion` |
| Validation | reason required for DeliveryFailed |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `invalid_transition`, 409 `concurrency_conflict` |
| Idempotency | `rowVersion` stops a repeat from applying twice |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-ORD-02, BR-ORD-06, BR-PAY-02 / FR-ORD-01, FR-ORD-05, FR-PAY-01 |

### `POST /admin/orders/{orderNumber}/cancel` (adminCancelOrder)

Cancel before shipment (T4).

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `AdminCancelRequest` | `reason`?, `rowVersion` |
| Response | 200, `AdminOrder`: `order`, `customerId`, `customerName`, `customerEmail`, `attempts`, `history`, `allowedStatuses`, `rowVersion` |
| Errors | 404 `not_found`, 409 `invalid_transition`, 409 `concurrency_conflict` |
| Idempotency | Cancelling a cancelled order returns it unchanged |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-ORD-03, BR-ORD-04 / FR-ORD-03, FR-ORD-05 |

### `POST /admin/orders/{orderNumber}/refunds` (adminRecordRefund)

Record that a flagged charge was refunded outside the application (T8).

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `RefundRequest` | `paymentAttemptId`, `note` |
| Response | 200, `AdminOrder`: `order`, `customerId`, `customerName`, `customerEmail`, `attempts`, `history`, `allowedStatuses`, `rowVersion` |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `refund_not_applicable` |
| Idempotency | A charge is refunded once; a repeat returns the order unchanged |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-PAY-01, BR-PAY-06 / FR-PAY-06 |

### `GET /admin/orders/{orderNumber}/invoice` (adminGetInvoice)

Invoice of any order.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `Invoice`: `invoiceNumber`, `issuedAt`, `cancelledAt`?, `sellerName`, `sellerEmail`, `sellerPhone`, `sellerAddress`, `customerName`, `customerEmail`, `order`, `isDemonstration` |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-PRC-07 / FR-PRC-05 |

## Admin: customers

### `GET /admin/customers` (adminListCustomers)

Customers with search.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Query | `q` (name or e-mail); `status` (`active` or `inactive`, optional; decision D5); `page` (1-based, default 1); `pageSize` (default 20; 1 to 100, otherwise 400). Newest first; only customers (an administrator is never listed) |
| Response | 200, `AdminCustomerPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-USR-05 / FR-USR-04 |

### `GET /admin/customers/{customerId}` (adminGetCustomer)

One customer with the latest 10 orders (the full list is `GET /admin/orders?customerId=`). `orderCount` counts every order of the customer, whatever its status. Never any credential, hash, token, stamp or lockout detail. Saved addresses are not part of it.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `AdminCustomer`: `customer`, `recentOrders` |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-USR-05 / FR-USR-04 |

### `POST /admin/customers/{customerId}/deactivate` (adminDeactivateCustomer)

Deactivate and end all sessions at once (T10).

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `AdminCustomer`: `customer`, `recentOrders` |
| Validation | Admin accounts are not customers and are 404 here |
| Errors | 404 `not_found` |
| Idempotency | Naturally idempotent |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-USR-05 / FR-USR-04 |

### `POST /admin/customers/{customerId}/reactivate` (adminReactivateCustomer)

Reactivate; the customer must sign in again.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `AdminCustomer`: `customer`, `recentOrders` |
| Errors | 404 `not_found` |
| Idempotency | Naturally idempotent |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-USR-05 / FR-USR-04 |

## Admin: coupons

### `GET /admin/coupons` (adminListCoupons)

All coupons with derived state.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Query | `page` (1-based, default 1); `pageSize` (default 20; capped at 100 (48 on the storefront)) |
| Response | 200, `CouponPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-PRC-02 |

### `GET /admin/coupons/{couponId}` (adminGetCoupon)

One coupon.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `Coupon`: `id`, `code`, `type`, `value`, `minSubtotal`?, `usageLimit`?, `redeemedCount`, `startsAt`, `endsAt`, `isActive`, `state`, `rowVersion` |
| Errors | 404 `not_found` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | - / FR-PRC-02 |

### `POST /admin/coupons` (adminCreateCoupon)

Create a coupon.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `CouponInput` | `code`, `type`, `value`, `minSubtotal`?, `usageLimit`?, `startsAt`, `endsAt`, `isActive`, `rowVersion`? |
| Response | 201, `Coupon`: `id`, `code`, `type`, `value`, `minSubtotal`?, `usageLimit`?, `redeemedCount`, `startsAt`, `endsAt`, `isActive`, `state`, `rowVersion` |
| Validation | Percent 1-100 or fixed > 0, at most two decimals; endsAt after startsAt; code letters, digits, `-` and `_`, up to 32. `state` is `active`, `scheduled`, `expired`, `inactive` or `exhausted`, derived on read |
| Errors | 400 `validation_failed`, 409 `duplicate_code` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-PRC-03, BR-PRC-04 / FR-PRC-02, FR-PRC-03 |

### `PUT /admin/coupons/{couponId}` (adminUpdateCoupon)

Edit or (de)activate. Past orders are unaffected.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `CouponInput` | `code`, `type`, `value`, `minSubtotal`?, `usageLimit`?, `startsAt`, `endsAt`, `isActive`, `rowVersion`? |
| Response | 200, `Coupon`: `id`, `code`, `type`, `value`, `minSubtotal`?, `usageLimit`?, `redeemedCount`, `startsAt`, `endsAt`, `isActive`, `state`, `rowVersion` |
| Validation | Code cannot change after first use |
| Errors | 400 `validation_failed`, 404 `not_found`, 409 `duplicate_code`, 422 `usage_limit_below_redeemed`, 409 `concurrency_conflict` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-ORD-05 / FR-PRC-02, FR-PRC-03 |

## Admin: settings and activity

### `GET /admin/settings` (adminGetSettings)

Store, inventory, shipping, tax and notification settings.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Response | 200, `Settings`: `storeName`, `contactEmail`, `contactPhone`, `address`, `lowStockThreshold`, `deliveryFee`, `freeDeliveryThreshold`?, `taxRate`, `notifyOrderConfirmed`, `notifyOrderShipped`, `notifyOrderDelivered`, `notifyOrderCancelled`, `rowVersion` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-SET-01, BR-SET-03 / FR-SET-01, FR-SET-02, FR-SET-04, FR-NTF-01 |

### `PUT /admin/settings` (adminUpdateSettings)

Save settings; all or nothing.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Request `Settings` | `storeName`, `contactEmail`, `contactPhone`, `address`, `lowStockThreshold`, `deliveryFee`, `freeDeliveryThreshold`?, `taxRate`, `notifyOrderConfirmed`, `notifyOrderShipped`, `notifyOrderDelivered`, `notifyOrderCancelled`, `rowVersion` |
| Response | 200, `Settings`: `storeName`, `contactEmail`, `contactPhone`, `address`, `lowStockThreshold`, `deliveryFee`, `freeDeliveryThreshold`?, `taxRate`, `notifyOrderConfirmed`, `notifyOrderShipped`, `notifyOrderDelivered`, `notifyOrderCancelled`, `rowVersion` |
| Validation | Amounts >= 0; tax 0-100; threshold a whole number >= 0; valid e-mail |
| Errors | 400 `validation_failed`, 409 `concurrency_conflict` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-SET-02, BR-PRC-06, BR-CHK-03 / FR-SET-01, FR-SET-02, FR-SET-03, FR-CHK-03, FR-PRC-04, FR-NTF-01 |

### `GET /admin/activity-log` (adminListActivity)

Read-only administrative activity.

| | |
|---|---|
| Authentication / role | Bearer, Admin |
| Ownership | - |
| Query | `page` (1-based, default 1); `pageSize` (default 20; 1 to 100, otherwise 400). Newest first, no filters (decision D3). Only actions of administrators and of the application itself; `details` is the stored JSON, `actorName` is null for the application; no correlation id |
| Response | 200, `ActivityPage`: `items`, `page`, `pageSize`, `totalItems`, `totalPages` |
| Pagination | `page`, `pageSize` |
| Rate limit | 300 / minute per IP |
| Rules / requirements | BR-LOG-01 / FR-LOG-01 |
