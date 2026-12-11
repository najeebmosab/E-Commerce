# Authorization Matrix

Three kinds of caller: anonymous visitor, authenticated Customer, Administrator. Everything is denied unless listed. The server enforces this; the frontend only hides what would be refused.

## By resource

| Resource | Anonymous | Customer | Admin |
|---|---|---|---|
| Published catalog, store info, images | Read | Read | Read |
| Draft and archived products | - | - | Read, write |
| Categories, brands, variants, images | Read (public views) | Read (public views) | Write |
| Guest cart pricing | Use | Use | Use |
| Server cart | - | **Own** | - |
| Profile and password | - | **Own** | Own |
| Addresses | - | **Own** | - |
| Checkout and placing orders | - | **Own** | - |
| Orders and invoices | - | **Own**: read, cancel | All: read, change status, cancel |
| Payment attempts | - | **Own**: start | All: read |
| Refund records | - | - | Create, read |
| Inventory and movements | Availability only | Availability only | Read, adjust |
| Customer accounts | - | - | Read, deactivate, reactivate |
| Coupons | Apply by code | Apply by code | Manage |
| Settings | Public subset | Public subset | Read, write |
| Dashboard, activity log | - | - | Read |

"**Own**" means the record's owner is the caller; anything else is answered `404`.

An Admin is not a shopper: admin accounts have no cart, addresses or orders. A Customer can never become an Admin through the application. Admins cannot see passwords, and no endpoint deletes an account or changes a role.

## Escalation and BOLA defences

| Attempt | Defence |
|---|---|
| Customer calls `/admin/*` | Role policy on the admin base controller → 403 |
| Customer reads another order, invoice, address or payment session by guessing its id | Owner filter inside the query → 404 |
| Request body contains `role`, `customerId`, `price`, `total` or `status` | Not in the request record; unknown members rejected |
| Token edited to change role | Signature check fails |
| Deactivated user keeps using a token | Session check on every request |
| Gateway endpoint called without the secret | Signature check |

## By endpoint

Generated from [../api/tools/api_spec.py](../api/tools/api_spec.py). ✓ allowed, — refused.

<!-- matrix:start -->
| Endpoint | Anonymous | Customer | Admin | Ownership |
|---|---|---|---|---|
| `GET /store` | ✓ | ✓ | ✓ |  |
| `GET /categories` | ✓ | ✓ | ✓ |  |
| `GET /brands` | ✓ | ✓ | ✓ |  |
| `GET /products` | ✓ | ✓ | ✓ |  |
| `GET /products/{slug}` | ✓ | ✓ | ✓ |  |
| `GET /media/{storageKey}` | ✓ | ✓ | ✓ |  |
| `GET /health` | ✓ | ✓ | ✓ |  |
| `POST /auth/register` | ✓ | ✓ | ✓ |  |
| `POST /auth/login` | ✓ | ✓ | ✓ |  |
| `POST /auth/refresh` | refresh cookie | refresh cookie | refresh cookie |  |
| `POST /auth/logout` | refresh cookie | refresh cookie | refresh cookie |  |
| `POST /auth/forgot-password` | ✓ | ✓ | ✓ |  |
| `POST /auth/reset-password` | ✓ | ✓ | ✓ |  |
| `GET /me` | — | ✓ | ✓ | Self |
| `PUT /me` | — | ✓ | ✓ | Self |
| `POST /me/password` | — | ✓ | ✓ | Self |
| `GET /me/addresses` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `POST /me/addresses` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `PUT /me/addresses/{addressId}` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `DELETE /me/addresses/{addressId}` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `PUT /me/addresses/{addressId}/default` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `POST /cart/preview` | ✓ | ✓ | ✓ |  |
| `GET /cart` | — | ✓ | — | Self |
| `POST /cart/items` | — | ✓ | — | Self |
| `PUT /cart/items/{variantId}` | — | ✓ | — | Self |
| `DELETE /cart/items/{variantId}` | — | ✓ | — | Self |
| `POST /cart/merge` | — | ✓ | — | Self |
| `POST /checkout/quote` | — | ✓ | — | Self |
| `POST /orders` | — | ✓ | — | Self; the address must be mine |
| `GET /orders` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `GET /orders/{orderNumber}` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `POST /orders/{orderNumber}/cancel` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `GET /orders/{orderNumber}/invoice` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `POST /orders/{orderNumber}/payment-attempts` | — | ✓ | — | Only the caller's own record; otherwise 404 |
| `POST /sim-gateway/sessions/{sessionReference}/complete` | — | ✓ | — | The session's order must be mine |
| `POST /payments/notifications` | gateway signature | gateway signature | gateway signature | Authenticated by HMAC signature |
| `GET /admin/dashboard` | — | — | ✓ |  |
| `GET /admin/dashboard/sales` | — | — | ✓ |  |
| `GET /admin/products` | — | — | ✓ |  |
| `GET /admin/products/{productId}` | — | — | ✓ |  |
| `POST /admin/products` | — | — | ✓ |  |
| `PUT /admin/products/{productId}` | — | — | ✓ |  |
| `POST /admin/products/{productId}/status` | — | — | ✓ |  |
| `PUT /admin/products/{productId}/options` | — | — | ✓ |  |
| `POST /admin/products/{productId}/variants` | — | — | ✓ |  |
| `PUT /admin/products/{productId}/variants/{variantId}` | — | — | ✓ |  |
| `POST /admin/products/{productId}/images` | — | — | ✓ |  |
| `PUT /admin/products/{productId}/images/{imageId}` | — | — | ✓ |  |
| `DELETE /admin/products/{productId}/images/{imageId}` | — | — | ✓ |  |
| `GET /admin/brands` | — | — | ✓ |  |
| `POST /admin/brands` | — | — | ✓ |  |
| `PUT /admin/brands/{brandId}` | — | — | ✓ |  |
| `DELETE /admin/brands/{brandId}` | — | — | ✓ |  |
| `GET /admin/categories` | — | — | ✓ |  |
| `POST /admin/categories` | — | — | ✓ |  |
| `PUT /admin/categories/{categoryId}` | — | — | ✓ |  |
| `DELETE /admin/categories/{categoryId}` | — | — | ✓ |  |
| `GET /admin/inventory` | — | — | ✓ |  |
| `POST /admin/inventory/{variantId}/adjustments` | — | — | ✓ |  |
| `GET /admin/inventory/{variantId}/movements` | — | — | ✓ |  |
| `GET /admin/orders` | — | — | ✓ |  |
| `GET /admin/orders/{orderNumber}` | — | — | ✓ |  |
| `POST /admin/orders/{orderNumber}/status` | — | — | ✓ |  |
| `POST /admin/orders/{orderNumber}/cancel` | — | — | ✓ |  |
| `POST /admin/orders/{orderNumber}/refunds` | — | — | ✓ |  |
| `GET /admin/orders/{orderNumber}/invoice` | — | — | ✓ |  |
| `GET /admin/customers` | — | — | ✓ |  |
| `GET /admin/customers/{customerId}` | — | — | ✓ |  |
| `POST /admin/customers/{customerId}/deactivate` | — | — | ✓ |  |
| `POST /admin/customers/{customerId}/reactivate` | — | — | ✓ |  |
| `GET /admin/coupons` | — | — | ✓ |  |
| `GET /admin/coupons/{couponId}` | — | — | ✓ |  |
| `POST /admin/coupons` | — | — | ✓ |  |
| `PUT /admin/coupons/{couponId}` | — | — | ✓ |  |
| `GET /admin/settings` | — | — | ✓ |  |
| `PUT /admin/settings` | — | — | ✓ |  |
| `GET /admin/activity-log` | — | — | ✓ |  |
<!-- matrix:end -->
