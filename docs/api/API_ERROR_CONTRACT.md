# API Error Contract

Every error is [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457) Problem Details, `Content-Type: application/problem+json`.

```json
{
  "type": "https://e-ecommerc.example/errors/out_of_stock",
  "title": "Not enough stock",
  "status": 409,
  "code": "out_of_stock",
  "traceId": "0af7651916cd43dd8448eb211c80319c",
  "lines": [{ "variantId": 14, "requested": 2, "available": 1 }]
}
```

| Member | Rule |
|---|---|
| `code` | Stable, lower case with underscores, machine readable. **The client translates this**; it never shows `title` or `detail` to users. |
| `title` | Short English summary for developers. |
| `status` | Matches the HTTP status. |
| `traceId` | Correlation id; also in the `X-Correlation-Id` response header and in server logs. |
| `errors` | Only for `validation_failed`: field path → list of `{ "code": "...", "params": {} }`. Field codes: `required`, `too_long`, `too_short`, `invalid_format`, `out_of_range`, `not_allowed`, `already_used`. |
| `reason` | Only for `coupon_invalid`. |
| `quote` | Only for `total_changed`. |
| `lines` | Only for `out_of_stock`. |

```json
{
  "code": "validation_failed",
  "status": 400,
  "errors": { "email": [{ "code": "invalid_format" }], "password": [{ "code": "too_short", "params": { "min": 8 } }] }
}
```

## Status codes

| Status | Used for |
|---|---|
| 400 | Malformed request or invalid fields |
| 401 | Not authenticated |
| 403 | Authenticated, not allowed |
| 404 | Missing, **or owned by someone else** (BR-USR-04) |
| 409 | Valid request that conflicts with current state |
| 413, 415 | Upload size or type |
| 422 | Well-formed but refused by a business rule |
| 429 | Rate limit |
| 500 | Bug or outage. No stack trace, SQL or path is ever returned |

Invalid input never produces a 500 (AC-NFR-05). A database constraint violation is translated to its business code.

## Error codes

Generated from [tools/api_spec.py](tools/api_spec.py).

<!-- codes:start -->
| Code | HTTP | Meaning |
|---|---|---|
| `validation_failed` | 400 | One or more fields are invalid; see `errors`. |
| `idempotency_key_required` | 400 | The `Idempotency-Key` header is missing or not a UUID. |
| `unauthenticated` | 401 | No valid access token. |
| `session_expired` | 401 | The session ended: expired, signed out, revoked or the account was deactivated. |
| `invalid_credentials` | 401 | E-mail or password is wrong. Same answer for unknown e-mails and locked accounts. |
| `invalid_signature` | 401 | Payment notification signature or timestamp is not acceptable. |
| `forbidden` | 403 | Signed in, but this role may not do this. |
| `account_deactivated` | 403 | Correct password, but the account is deactivated. |
| `csrf_rejected` | 403 | Missing `X-CSRF` header or foreign `Origin` on a cookie request. |
| `not_found` | 404 | No such resource, or it belongs to someone else. |
| `refresh_superseded` | 409 | This refresh token was just rotated by a parallel request. Retry once with the new cookie. |
| `concurrency_conflict` | 409 | The record changed since it was loaded (`rowVersion` mismatch). |
| `duplicate_email` | 409 | An account with this e-mail exists. |
| `duplicate_sku` | 409 | SKU already used (any letter case). |
| `duplicate_name` | 409 | Name already used. |
| `duplicate_code` | 409 | Coupon code already used. |
| `in_use` | 409 | Cannot delete: other records refer to it. |
| `cart_empty` | 409 | The cart has no lines. |
| `cart_item_unavailable` | 409 | A line refers to a product that can no longer be bought. |
| `quantity_exceeds_stock` | 409 | Requested quantity is above available stock. |
| `out_of_stock` | 409 | Stock ran out while placing the order; `lines` lists them. |
| `total_changed` | 409 | The total differs from `expectedTotal`; `quote` holds the new one. |
| `coupon_unavailable` | 409 | The coupon stopped being valid while placing the order. |
| `invalid_transition` | 409 | The order or product cannot move to that state from its current one. |
| `order_not_payable` | 409 | The order is not awaiting payment, or its payment window ended. |
| `insufficient_stock` | 409 | The adjustment would make stock negative. |
| `refund_not_applicable` | 409 | That charge is not flagged as needing a refund. |
| `file_too_large` | 413 | Upload exceeds the size limit. |
| `unsupported_media_type` | 415 | Only JPEG, PNG or WebP images. |
| `coupon_invalid` | 422 | Coupon cannot be applied; `reason` is one of not_found, inactive, not_started, expired, below_minimum, used_up. |
| `idempotency_key_reused` | 422 | The key was already used with a different request. |
| `password_incorrect` | 422 | The current password is wrong. |
| `reset_token_invalid` | 422 | The reset link is invalid, expired or already used. |
| `invalid_image` | 422 | The file is not a readable image or exceeds the pixel limit. |
| `publish_requirements_not_met` | 422 | Publishing needs an English name, a category, an image and an active priced variant. |
| `category_depth_exceeded` | 422 | Categories have two levels only. |
| `usage_limit_below_redeemed` | 422 | The limit is lower than the number of uses already made. |
| `rate_limited` | 429 | Too many requests; see `Retry-After`. |
| `internal_error` | 500 | Unexpected failure. Nothing internal is disclosed. |
<!-- codes:end -->
