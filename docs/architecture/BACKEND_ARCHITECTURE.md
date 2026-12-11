# Backend Architecture

ASP.NET Core 10, C#, EF Core 10. Controller-based API (DEC-053). Status: foundation and schema implemented in Stage 01; the rest is design.

## Layers

| Project | Contains | May reference | Must not contain |
|---|---|---|---|
| Domain | Entities, value objects, order and payment state machines, price calculation | Nothing | EF, ASP.NET, I/O, `DateTime.Now` |
| Application | One handler per use case, request/response records, authorization of resource ownership, interfaces for what it needs | Domain, EF Core abstractions | SQL Server specifics, HTTP types |
| Infrastructure | DbContext, mappings, migrations, SQL locks, Identity, files, e-mail, gateway, background jobs | Application, Domain | Business decisions |
| Api | Controllers, authentication setup, validation of request shape, Problem Details, DI wiring | Application, Infrastructure | Business logic, direct database access |

A unit test fails the build if Domain references another project or Application references Infrastructure.

## Domain

| Type | Invariants it protects |
|---|---|
| `Order` (with `OrderItem`) | Legal status transitions (BR-ORD-02) and the resulting payment status; lines sum to subtotal; snapshots are set once |
| `PriceCalculator` | The formula in [Money](../database/DATABASE_ARCHITECTURE.md#money), pure and exhaustively tested |
| `Coupon` | Value ranges; whether it applies to a subtotal at a given time, with the reason if not |
| `PaymentAttempt` | `Succeeded` is final; applied and needs-refund only when succeeded |
| `Product` (with options, variants, images) | At most two options; publishing requirements |
| `Cart` | One line per variant; quantity at least 1; merge rules (BR-CART-03) |

Entities change only through methods that return a result; status properties have private setters. Simple records (brand, address, settings) stay simple: no behaviour is invented for them.

## Application

- A handler is a plain class: `Task<Result<TResponse>> Handle(TRequest, CancellationToken)`. It is registered in DI and called directly by a controller action. **No mediator, no pipeline behaviours.**
- Handlers use `IAppDbContext` (the `DbSet`s and `SaveChangesAsync`) directly. **No repository or unit-of-work wrapper** around EF Core.
- Abstractions exist only where the implementation is outside the layer: SQL locking (`IOrderLock`, `IStockWriter`, `ICouponWriter`), `IFileStore`, `IEmailSender`, `IPaymentGateway`, `ICurrentUser`, and .NET's `TimeProvider`.
- Transactions are opened by the handler through a small helper that wraps EF's execution strategy ([rules](../database/TRANSACTION_STRATEGY.md#1-rules-for-every-write)).
- Order cancellation, expiry and delivery failure share one domain method and one persistence routine, so the rules exist once.

## DTOs and mapping

Entities never cross the API. Reads project straight into response records with LINQ `Select`. Writes accept request records with only the fields a caller may set, which prevents mass assignment. Mapping is hand-written.

## Validation

1. **Shape** (required, length, range, format): attributes on request records, run by controller model validation (`[ApiController]`). Failures → `400 validation_failed` with field codes.
2. **Business** (stock, uniqueness, transitions): in handlers and Domain, returned as typed errors.
3. **Database constraints:** the backstop.

## Errors

Expected failures are `Result` values carrying a code from the [error contract](../api/API_ERROR_CONTRACT.md). One mapper turns them into Problem Details. Unexpected exceptions go to one `IExceptionHandler`, which logs them with the correlation id and returns `internal_error`. Unique-constraint violations (2601, 2627) are mapped to their business code.

## Composition root

`Program.cs` calls `AddApplication()` and `AddInfrastructure(configuration)`, then registers authentication, authorization policies, rate limiting and OpenAPI. Options classes are validated at startup (`ValidateOnStart`): a missing signing key or connection string stops the application with a clear message.

Middleware order: correlation id → request log → security headers → exception handler → status code pages → HSTS (outside development) and HTTPS redirect → routing → CORS (development only) → rate limiter → authentication (with the session check) → authorization → endpoints.

## Configuration

| Source | Content |
|---|---|
| `appsettings.json` | Non-secret defaults |
| User secrets (development), environment variables (elsewhere) | Connection string, JWT signing key, gateway secret, bootstrap admin |
| Database (`StoreSettings`) | What an Admin may change. Never secrets (BR-SET-03) |

## Background services

| Service | Interval | Work |
|---|---|---|
| `PaymentExpiryService` | 60 s | Cancel overdue unpaid orders, one transaction each (T5) |
| `EmailOutboxService` | 15 s | Send pending messages; retry after 1, 5, 30 minutes; then mark Failed |
| `SessionCleanupService` | 24 h | Delete sessions 30 days past expiry |

Each iteration uses its own DI scope, catches and logs errors, and stops cleanly on shutdown. A failed e-mail never affects an order.

## Simulated payment gateway

Lives in Infrastructure behind `IPaymentGateway`, enabled by configuration. The sandbox screen tells it which scenario to play; it then builds a notification, signs it with the shared secret and **POSTs it to the public webhook over HTTP**, so the real verification path is always exercised. Delayed and timeout scenarios use an in-memory timer; a restart loses a pending one, which is indistinguishable from a gateway that never answered.

## E-mail

`IEmailSender` has one implementation now: write an `.eml` file to a configured folder. Templates are localized from resource files in the order's language. Password-reset messages are sent from an in-memory queue and are **not** stored in the database, so reset tokens are never persisted.

## Files

`IFileStore` writes to a folder outside the web root. Names are generated; images are decoded and re-encoded to WebP ([upload rules](../security/SECURITY_ARCHITECTURE.md#file-uploads)).

## Logging

`ILogger` with the JSON console formatter. Every entry has the correlation id and, when signed in, the user id. Never logged: passwords, tokens, cookies, signatures, request bodies of authentication endpoints, addresses, or e-mail addresses. Administrative and security events also go to `AuditLogEntries`.
