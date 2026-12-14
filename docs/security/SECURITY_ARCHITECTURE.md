# Security Architecture

Professional Security (ARCH-004, DEC-031), aligned with the OWASP Top 10 and ASVS practices. This is the design. Stage 02 implemented the account, session, CSRF, authorization and rate-limiting parts ([what was verified](../reports/STAGE_02_REPORT.md)); uploads, payments and separate database logins are not built yet. **No conformance is claimed.**

Related: [authentication flows](AUTHENTICATION_FLOWS.md) · [authorization matrix](AUTHORIZATION_MATRIX.md) · [threat model](THREAT_MODEL.md) · [test plan](SECURITY_TEST_PLAN.md)

## Accounts and passwords

| Setting | Value |
|---|---|
| Framework | ASP.NET Core Identity; e-mail is the user name and is unique |
| Hashing | Identity's PBKDF2-HMAC-SHA512 hasher, iteration count raised to **210,000** |
| Password policy | Customer: 8–128 characters (BR-USR-01). Admin: at least 12. No composition rules; reject the 1,000 most common passwords (list shipped with the app) |
| Lockout | 5 failed attempts → 15 minutes. The response stays `invalid_credentials` |
| Enumeration | Sign-in and password recovery answer identically for unknown e-mails. Registration does say that an e-mail is taken (AC-USR-01 requires rejection); it is rate limited |
| Roles | `Admin`, `Customer`. Registration always creates a Customer. Admins come only from the bootstrap command |
| E-mail confirmation | Not in the approved scope |

## Tokens and sessions

| | Access token | Refresh token |
|---|---|---|
| Form | JWT, HMAC-SHA256, key ≥ 256 bits from configuration | 256 random bits, opaque |
| Lifetime | 10 minutes | Customer: 7 days idle, 30 days absolute. Admin: 8 hours idle, 24 hours absolute |
| Held by | JavaScript memory only | Cookie `__Secure-rt`: `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` |
| At rest on server | Not stored | SHA-256 hash only |
| Claims | `sub`, `sid` (session), `role`, `iss`, `aud`, `exp`, `iat`, `jti` | none |

**Nothing authenticating is ever placed in `localStorage` or `sessionStorage`.**

**Immediate revocation.** On every authenticated request the server loads the session named by `sid` and its user, and rejects the request unless the session is not revoked, not past its absolute expiry, and the user is active. Sign-out, password change or reset, token reuse and deactivation therefore take effect on the very next request, even though the JWT has not expired (DEC-021). The cost is one indexed lookup per request; it is not cached.

Rotation, reuse detection and the parallel-refresh window: [AUTHENTICATION_FLOWS.md](AUTHENTICATION_FLOWS.md).

## CSRF

Only `/auth/refresh` and `/auth/logout` act on a cookie; every other call needs a bearer token that a foreign site cannot attach. Those two, plus sign-in and registration (against login CSRF), require all of:

1. `SameSite=Strict` cookie.
2. Header `X-CSRF: 1` (a cross-site form cannot set it, and CORS is closed).
3. `Origin`, when present, equal to the application's own origin.

## Authorization

- Deny by default: the fallback policy requires authentication; public endpoints opt out explicitly.
- Everything under `/admin` inherits one base controller with the `Admin` policy.
- **Ownership** is part of the query, not a check afterwards: customer handlers filter by the user id from the token (`WHERE CustomerId = @me`). A foreign or missing record gives the same `404`.
- No endpoint accepts a user id from a customer. Cart and profile are addressed as "mine".
- Prices, totals, status, role and owner are never bound from a request.

Per-endpoint rules: [AUTHORIZATION_MATRIX.md](AUTHORIZATION_MATRIX.md).

## Transport and browser

| Control | Setting |
|---|---|
| HTTPS | Required; HTTP redirects; HSTS `max-age=31536000` outside development |
| CORS | **No cross-origin access.** Same-origin deployment, dev proxy |
| CSP | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` |
| Other headers | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`; no `Server` header |
| Hosts | `AllowedHosts` set explicitly |

`'unsafe-inline'` for styles is needed because Angular injects component styles at run time (a per-response nonce would remove it; reconsider in Stage 09). Scripts get no such exception. Angular's critical-CSS inlining is disabled so no inline script is emitted.

## Input and output

| Threat | Control |
|---|---|
| XSS | Angular's escaping; no `innerHTML` with user data and no `bypassSecurityTrust*`; catalog descriptions are plain text; e-mail templates encode all values |
| SQL injection | EF Core parameterised queries; the few raw statements use interpolated-parameter APIs only; sort keys come from a fixed list |
| Mass assignment | Dedicated request records; unknown JSON members rejected |
| Validation | Lengths and ranges on every field, mirroring column sizes; body size limits |
| Open redirect | `returnUrl` must be a relative path |

## Rate limiting

ASP.NET Core rate limiter, in memory, per the limits listed on each endpoint in [API_ENDPOINTS.md](../api/API_ENDPOINTS.md). Sign-in and recovery are keyed by IP **and** submitted e-mail. `GET /media/*` has its own count of 1200 a minute per address, apart from the general 300 (DEC-071), so that browsing pictures does not use up the limit of everything else. Rejections return `429` with `Retry-After`. Behind a proxy, the client address is taken only from configured trusted proxies.

## File uploads

Admin only. In order:

1. Request limit 5 MB, enforced before buffering.
2. Extension and declared type in {JPEG, PNG, WebP}; **the file's signature bytes must match**. SVG is refused.
3. Read dimensions before decoding; refuse above 25 megapixels (decompression bombs).
4. Decode and **re-encode to WebP** with SkiaSharp. This discards metadata (including location) and anything appended to the file.
5. Name = random GUID + `.webp`, written outside the web root. The client's file name is never used.
6. Served by `/media/{storageKey}` after matching the key's exact format, with `Content-Type: image/webp` and `nosniff`. A narrower copy is made only for the widths 320, 480 and 800 (`?w=`), from the stored picture, one at a time, once; any other width is refused, so requests cannot produce files without end (DEC-070).

## Payment security

- No card number, expiry or CVV is ever requested, transmitted, logged or stored. The sandbox screen has only scenario buttons.
- Amounts come from the order on the server.
- Each attempt has its own random session reference; knowing one reveals nothing about another.
- The simulator endpoint requires the owning customer and is a development-only control: it is disabled by default and cannot be enabled in Production (DEC-051).

## Payment notifications

```
X-SimPay-Timestamp: <unix seconds>
X-SimPay-Signature: v1=<hex HMAC-SHA256(secret, timestamp + "." + raw body)>
```

1. Signature checked over the **raw bytes** with a constant-time comparison.
2. Timestamp within 5 minutes of server time (replay window).
3. `eventId` unique in the database (replay and duplicates).
4. Session must exist; amount and currency must equal the attempt's.
5. Then transaction T3 ([rules](../database/TRANSACTION_STRATEGY.md#t3-apply-a-payment-notification)): late and duplicate successes are flagged for refund without disturbing a valid state.

A rejected signature returns `401 invalid_signature`, changes nothing and is logged without the body. A delayed notification is signed when it is sent, so delay and replay protection do not conflict.

## Secrets

| Secret | Development | Elsewhere |
|---|---|---|
| Connection string, JWT signing key, gateway secret, bootstrap admin | .NET user secrets | Environment variables |

Nothing secret in `appsettings*.json`, the frontend, the database settings table or Git. `.gitignore` excludes secrets, uploads and the mail folder from the first commit. Startup fails if a secret is missing or a key is too short; there are **no default keys or passwords**. ASP.NET Data Protection keys (used for reset tokens) are persisted to a protected folder outside the repository.

## Database access

Two logins: a **runtime** login with read and write on application tables only, with `UPDATE`/`DELETE` denied on `AuditLogEntries`, `StockMovements`, `OrderStatusHistory` and `Refunds`; and a **migration** login with schema rights, used only to apply migrations. Neither is `sa`.

## Personal data and logging

Columns are classified in the [data dictionary](../database/DATA_DICTIONARY.md). Logs carry ids, not names, e-mails, addresses, tokens or request bodies. Error responses contain a trace id and nothing internal.

## Audit

`AuditLogEntries` records: changes to products, prices, stock, order status, payment status, refunds, coupons, customer status and settings (BR-LOG-01), plus security events (reuse detected, lockout, rejected notification). Entries are append-only and contain no secrets.

## Supply chain

Exact versions and lock files; `npm audit` and `dotnet list package --vulnerable --include-transitive` in the quality gates; a licence check against the allowed list in the [quality gates](../testing/QUALITY_GATES.md#security); PrimeNG-family packages are prohibited (DEC-040); secret scanning before the first push (GitHub secret scanning once the repository exists, Phase 06).
