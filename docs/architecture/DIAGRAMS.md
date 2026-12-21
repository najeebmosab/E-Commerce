# Architecture Diagrams

Six diagrams of the system **as implemented**, each checked against the source code (the file that proves each claim is named under the diagram). They complement the design-stage documents in this folder; where a design document and the code differ, the code and this page are right (see [Differences from the design documents](#differences-from-the-design-documents)).

Scope: a portfolio application for **one store and one warehouse**, designed to run as **one instance**. Nothing here describes a deployed or horizontally scaled system.

1. [System architecture](#1-system-architecture)
2. [Frontend and backend organisation](#2-frontend-and-backend-organisation)
3. [Database relationships](#3-database-relationships)
4. [Authentication and authorization](#4-authentication-and-authorization)
5. [Checkout and inventory consistency](#5-checkout-and-inventory-consistency)
6. [Caching, rate limiting and performance architecture](#6-caching-rate-limiting-and-performance-architecture)

---

## 1. System architecture

```mermaid
flowchart LR
    visitor([Guest / Customer / Admin<br/>browser]) -->|HTTPS| spa
    subgraph client[Client]
        spa[Angular 21 SPA<br/>storefront, admin, auth<br/>lazy-loaded routes]
    end
    subgraph server[One ASP.NET Core 10 process]
        api[REST API /api/v1<br/>controllers, auth, rate limit,<br/>output cache, security headers]
        bg[Hosted background services<br/>order expiry, e-mail outbox,<br/>password-reset mailer, session cleanup]
        sim[Sandbox payment gateway<br/>simulator endpoints<br/>development only]
    end
    db[(SQL Server<br/>EF Core migrations)]
    files[(Upload folder<br/>product pictures)]
    mail[(Mail folder<br/>.eml files)]

    spa -->|"JSON + Bearer access token<br/>refresh cookie HttpOnly"| api
    api --> db
    api --> files
    bg --> db
    bg --> mail
    sim -->|HMAC-signed notifications| api
```

**Verified in code:** `Program.cs` (middleware order, controllers, health checks, `MapFallback`), `CartRegistration.cs`, `AccountsRegistration.cs` (the four `AddHostedService` registrations), `PaymentsController.cs` (`sim-gateway`).

Notes:
- **No external service.** Payments are simulated and e-mail is written to files. The simulator is refused in Production (the API will not start with it enabled).
- **The API does not serve the Angular build.** It has no static-file middleware; in development the Angular dev server proxies `/api` to it. The design assumes the SPA and API are published under **one origin** by a web server or reverse proxy (no CORS outside Development, `SameSite=Strict` cookie). That hosting is *not implemented in this repository*; it is listed under [deployment prerequisites](../../README.md#known-limitations-and-honest-scope).
- Process-local state (rate limiter, output cache, delayed simulator notifications) is not shared between instances, which is why a single instance is assumed.

---

## 2. Frontend and backend organisation

```mermaid
flowchart TB
    subgraph FE[frontend/src/app - Angular, standalone components and signals]
        direction TB
        routes[app.routes.ts<br/>lazy route groups]
        layouts[layouts<br/>storefront shell, admin shell]
        features[features<br/>storefront, auth, account, admin,<br/>not-found]
        shared[shared/ui<br/>design-system components]
        core[core<br/>api, auth, cart, catalog, orders,<br/>account, i18n, theme, notifications]
        routes --> layouts --> features
        features --> shared
        features --> core
    end
    subgraph BE[backend/src - ASP.NET Core 10]
        direction TB
        Api[ECommerce.Api<br/>controllers, authentication,<br/>middleware, error mapping]
        App[ECommerce.Application<br/>use-case contracts, DTOs,<br/>validation, Result/AppError]
        Dom[ECommerce.Domain<br/>entities, pricing and coupon rules,<br/>order lifecycle, no dependencies]
        Inf[ECommerce.Infrastructure<br/>EF Core, Identity, stock and coupon<br/>writers, payments, e-mail, images]
        Api --> App
        Api --> Inf
        Inf --> App
        Inf --> Dom
        App --> Dom
    end
    FE -->|REST JSON /api/v1| Api
```

**Verified in code:** the four project folders under `backend/src` and their references (`*.csproj`; an architecture test enforces the direction, see the README's testing section); `frontend/src/app/{core,layouts,shared,features}` and `app.routes.ts`, `features/*/*.routes.ts`.

Notes:
- Features do not import each other; `shared/ui` knows nothing about features or the API.
- Controllers contain HTTP concerns only: Domain rules (pricing, coupon eligibility, order state machine) are plain code without I/O; Infrastructure holds the transactions and SQL.
- Languages (English, Arabic, Hebrew) are runtime-switchable on the client (`core/i18n`); the API also reads `Accept-Language` and stores per-language translation rows.

---

## 3. Database relationships

Key columns only. Every table below is an EF Core entity in `AppDbContext` (31 `DbSet`s; ASP.NET Identity's own role and claim tables are omitted). Full detail: [ERD by area](../database/ERD.md), [data dictionary](../database/DATA_DICTIONARY.md), [`schema.sql`](../database/schema.sql).

```mermaid
erDiagram
    AspNetUsers ||--o{ AuthSessions : "signs in"
    AuthSessions ||--o{ RefreshTokens : "rotates"
    AspNetUsers ||--o{ CustomerAddresses : "saves"
    AspNetUsers ||--o| Carts : "has one"
    Carts ||--o{ CartItems : holds
    AspNetUsers ||--o{ Orders : places

    Categories ||--o{ Products : contains
    Brands |o--o{ Products : labels
    Products ||--|{ ProductVariants : "sold as"
    Products ||--o{ ProductImages : pictured
    Products ||--|{ ProductTranslations : "en / ar / he"
    ProductVariants ||--|| InventoryItems : "stock on hand"
    ProductVariants ||--o{ StockMovements : "history"
    ProductVariants ||--o{ CartItems : "in carts"

    Orders ||--|{ OrderItems : "snapshot lines"
    Orders ||--|{ OrderStatusHistory : history
    Orders ||--o| Invoices : billed
    Orders ||--o{ PaymentAttempts : "paid by"
    PaymentAttempts ||--o{ PaymentNotifications : "reported by"
    PaymentAttempts ||--o| Refunds : "refunded by"
    Orders ||--o{ StockMovements : moves
    Orders ||--o{ EmailOutbox : notifies
    Coupons ||--o{ CouponRedemptions : "used by"
    Orders ||--o| CouponRedemptions : uses

    InventoryItems {
        int VariantId PK
        int Quantity "CHECK >= 0"
    }
    Orders {
        int Id PK
        string OrderNumber UK
        guid IdempotencyKey "unique per customer"
        decimal GrandTotal
        string Status
        string PaymentStatus
    }
    OrderItems {
        int Id PK
        string Sku "snapshot"
        decimal UnitPrice "snapshot"
        int Quantity
    }
    Coupons {
        int Id PK
        string Code UK
        int UsageLimit
        int RedeemedCount
    }
```

Separate tables: `StoreSettings` (one row), `AuditLogEntries` (administrator actions; references the acting user only).

**Verified in code:** `Persistence/AppDbContext.cs` (`DbSet` list), `Orders/OrderService.cs` (an order copies the address, seller, customer, product names, SKU and price as a snapshot, so later catalogue edits never change an old order), `Inventory/StockWriter.cs` (`Quantity + change >= 0` guard).

---

## 4. Authentication and authorization

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (Angular)
    participant A as API
    participant D as SQL Server

    B->>A: POST /auth/login (e-mail, password)
    A->>D: verify PBKDF2 hash, lockout counter, create AuthSession + RefreshToken (hash only)
    A-->>B: 200 access token (10 min, kept in memory only)<br/>+ Set-Cookie refresh (HttpOnly, SameSite=Strict)

    B->>A: GET /orders  (Authorization: Bearer ...)
    A->>A: validate JWT signature, issuer, audience, expiry
    A->>D: OnTokenValidated: is the session still active and the account enabled?
    A->>A: policy Customer or Admin (role claim)
    A-->>B: 200 (only the caller's own rows)

    Note over B,A: Access token expired (401)
    B->>A: POST /auth/refresh (cookie + X-CSRF header)
    A->>A: RequireCsrf: header present and Origin, if sent, is our own
    A->>D: consume the presented refresh token once, issue its successor in the same session
    alt token already consumed more than 10 s ago (reuse)
        A->>D: revoke the whole session
        A-->>B: 401, signed out
    else first use
        A-->>B: 200 new access token + rotated cookie
    end
```

| Control | Value and source |
|---|---|
| Access token | JWT, **10 minutes** (`SessionPolicy.AccessTokenLifetime`), signing key from configuration (`Auth__SigningKey`), never stored in the repository |
| Session check | `OnTokenValidated = CheckSession` (`AuthenticationSetup.cs`): a revoked session or deactivated account fails immediately, not at token expiry |
| Refresh token | Opaque, **only a hash is stored**, rotated on every use, reuse detection; cookie `HttpOnly`, `SameSite=Strict` (`RefreshCookie.cs`) |
| CSRF | `X-CSRF` header and `Origin` check on cookie endpoints (`RequireCsrfAttribute.cs`) |
| Lockout | 5 failed attempts, 15 minutes (`AccountsRegistration.cs`); a decoy hash is verified for unknown e-mails to reduce account enumeration timing |
| Roles | `Admin` and `Customer` via `Authorize(Policy = ...)`: every `Admin*Controller` derives from `AdminControllerBase` (`Policies.Admin`); cart, checkout, orders and addresses require `Customer` |
| Ownership | Customer queries are filtered by the caller's id on every read and write; another customer's order answers "not found" |
| Administrator | Nobody can register as an administrator; there is no default account (`seed-admin` is a one-time, explicit command) |

Full flows: [AUTHENTICATION_FLOWS.md](../security/AUTHENTICATION_FLOWS.md), [authorization matrix](../security/AUTHORIZATION_MATRIX.md).

---

## 5. Checkout and inventory consistency

The whole placement is **one database transaction** (`OrderService.PlaceInTransactionAsync`). Locks are always taken in the same order so concurrent checkouts cannot deadlock: **user, cart, order (new row), stock by ascending variant id, coupon**.

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant A as API (OrderService)
    participant D as SQL Server

    B->>A: POST /checkout/quote
    A-->>B: server-computed total (delivery, tax, coupon)
    B->>A: POST /orders  {addressId, method, coupon, expectedTotal}<br/>Idempotency-Key header
    A->>D: BEGIN TRANSACTION
    A->>D: lock user row, lock cart row (UPDLOCK)
    A->>D: same key already used by this customer?
    alt same key and same request hash
        A-->>B: replay the earlier answer (no second order)
    else same key, different request
        A-->>B: error idempotency key reused
    end
    A->>D: read cart, current prices and availability (database, never the cache)
    A->>A: compute total with the domain rules
    alt total differs from expectedTotal
        A-->>B: 409 total_changed + fresh quote
    end
    A->>D: insert Order + OrderItems (snapshot) using OrderNumberSequence
    loop each cart line, ascending VariantId
        A->>D: UPDATE InventoryItems SET Quantity = Quantity - n<br/>WHERE VariantId = x AND Quantity - n >= 0
        A->>D: insert StockMovement (OrderPlaced)
    end
    alt any line had too little stock
        A->>D: ROLLBACK
        A-->>B: 409 out_of_stock with every short line
    end
    A->>D: coupon: UPDATE Coupons SET RedeemedCount + 1 WHERE still valid and under limit
    A->>D: status history, invoice and e-mail outbox row (cash on delivery), empty the cart
    A->>D: COMMIT
    A-->>B: 201 order number
```

How each risk is handled:

| Risk | Mechanism | Where |
|---|---|---|
| Overselling the last item | One **conditional `UPDATE ... WHERE Quantity + change >= 0`**; the database constraint is a second line of defence | `StockWriter.cs` |
| Double-click or network retry creates two orders | Required `Idempotency-Key`; unique per customer, with a request hash to detect a changed payload | `OrderService.cs` |
| Browser sends a stale or tampered price | The browser sends no price; it sends the `expectedTotal` it was shown. The server recomputes and answers `total_changed` if it differs | `OrderService.cs` |
| Coupon used past its limit | Conditional `UPDATE` that re-checks validity, limit and that type and value still match | `CouponWriter` |
| Deadlocks | Fixed lock order, stock in ascending variant id | `OrderService.cs` comments and code |
| Unpaid electronic orders hold stock forever | Electronic orders start `PendingPayment` with a **30-minute** window; a background service expires them and returns the stock | `OrderLifecycle.PaymentWindow`, `OrderExpiryService` |
| Forged or replayed payment notification | HMAC-SHA256 signature, time window, event-id uniqueness (`PaymentNotifications.EventId`), amount and currency checks; a late success on a closed order is flagged for an administrator refund and never changes the order | `PaymentsController.cs`, `PaymentNotification` |
| E-mail sent twice | Outbox with a lease; delivery is **at least once**, not exactly once (accepted limitation) | `OrderEmails.cs` |

Evidence: the concurrency, idempotency and race tests in the backend suite, and the reconciliation query over orders, stock and payments ([`tools/reconciliation`](../../tools/reconciliation/)), which ended each performance run at 33/33 checks.

---

## 6. Caching, rate limiting and performance architecture

```mermaid
flowchart TB
    req([HTTP request]) --> sec[Security headers, correlation id,<br/>exception handler]
    sec --> rl{"Rate limiter<br/>fixed window per client address<br/>300 / min, pictures 1,200 / min"}
    rl -->|over the limit| r429[429 Too Many Requests]
    rl --> auth[Authentication + authorization]
    auth --> ev[Cache eviction hook:<br/>any successful write under admin, orders,<br/>payments or sim-gateway bumps the catalog version]
    ev --> oc{"Output cache<br/>public catalog GET only<br/>key = path + query + language + version"}
    oc -->|"hit (anonymous, 10 s)"| fast[Response from memory]
    oc -->|miss| ctl[Controller]
    ctl --> uc[Use case]
    uc -->|"projection queries,<br/>narrow keyed paging"| db[(SQL Server)]
    uc -->|"cart, quote, order, stock:<br/>always the database"| db
    db --> ctl
    ctl -->|"store if anonymous, no cookie,<br/>under 512 KB"| oc
```

| Element | Behaviour | Where |
|---|---|---|
| Output cache | Categories, brands, store, product list and product page only. **10 s** (`Catalog:CacheSeconds`, `0` disables), 32 MB total, 512 KB per entry, concurrent misses coalesce into one database call. Never stores a request with an `Authorization` header or a response that sets a cookie | `Middleware/CatalogCache.cs` |
| Invalidation | A version number is part of the key and is bumped by every successful non-GET under `/api/v1/admin`, `/orders`, `/payments`, `/sim-gateway`, so a read that started before a write cannot repopulate the cache with stale data after the write returns | `CatalogCache.cs` |
| Money-critical reads | Cart, quote and order services **never read the cache**; tests assert that checkout charges the database price while the cache still shows the old one | `CatalogCacheTests` |
| Rate limiting | Global fixed-window limiter per remote address: 300 requests/min, 1,200 for picture reads, health probes exempt; per-endpoint policies (`EndpointRateLimit`) on register, sign-in, refresh, password recovery and change, quote, cart preview, order placement and uploads. Behind a proxy it needs `ForwardedHeaders` configured, otherwise all visitors share one partition | `Middleware/RateLimiting.cs`, `ForwardedHeadersSetup.cs` |
| Query shape | Product lists use narrow projections and keyed paging; a query-count test bounds commands per list request (6) independent of page size | [PERFORMANCE_AUDIT.md](../performance/PERFORMANCE_AUDIT.md) |
| Scope | In-memory and **per instance**: correct for one instance, not shared across several. Cached reads can lag changes made *outside* the API (database edits, the background expiry sweep) by up to 10 s, on display only | `CatalogCache.cs` |

Measured effect and its limits (one 4-core laptop, load generator and database on the same machine): [PERFORMANCE_AUDIT.md](../performance/PERFORMANCE_AUDIT.md), with the accepted limitations in [DEC-109](../../DECISIONS.md).

---

## Differences from the design documents

Found while verifying these diagrams; the design documents are kept as historical records.

| Design document says | Implementation |
|---|---|
| [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) shows the API serving the built SPA as static files | The API has no static-file middleware. The Angular app is built and served separately (dev server with `/api` proxy; `e2e/serve-dist.mjs` for production-build checks). Same-origin hosting is a deployment assumption, not repository code |
| Design lists background services as "payment expiry, e-mail outbox, session cleanup" | Four hosted services: those three plus a password-reset mailer |
| No caching layer in the original design ("no cache server") | An in-process output cache for the public catalogue was added during the performance audit (still no external cache server) |
