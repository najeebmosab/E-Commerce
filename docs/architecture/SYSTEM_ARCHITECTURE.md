# System Architecture

Pragmatic Clean Architecture (ARCH-002, DEC-029): one Angular application, one ASP.NET Core backend, one SQL Server database, one repository. Status: design.

> **Accuracy note (2026-12-21):** this is the design-stage document and is kept as written. Where it differs from the code (for example, the API does not serve the built SPA as static files, there are four background services, and a catalog output cache was added later), [DIAGRAMS.md](DIAGRAMS.md) describes the implementation and lists the differences.

Related: [backend](BACKEND_ARCHITECTURE.md) · [frontend](FRONTEND_ARCHITECTURE.md) · [project structure](PROJECT_STRUCTURE.md) · [localization](LOCALIZATION_ARCHITECTURE.md) · [database](../database/DATABASE_ARCHITECTURE.md) · [API](../api/API_ARCHITECTURE.md) · [security](../security/SECURITY_ARCHITECTURE.md)

## Context

```mermaid
flowchart LR
    guest([Guest]) -->|browse, keep a cart| sys
    customer([Customer]) -->|buy, track orders| sys
    admin([Admin]) -->|run the store| sys
    sys[e-ecommerc<br/>store and administration]
    sys -->|order e-mails and password links| mail[(Development mailbox<br/>files on disk)]
    sys <-->|signed payment notifications| gw[Simulated payment gateway<br/>part of the application]
```

There is no external service. The gateway is simulated inside the application but talks to it the way a real one would: over HTTP, with signed notifications.

## Containers

```mermaid
flowchart TB
    subgraph browser[Browser]
        spa[Angular 21 application<br/>Storefront + Admin, lazy loaded]
    end
    subgraph server[One ASP.NET Core 10 process]
        static[Static files: the built SPA]
        api[REST API /api/v1]
        jobs[Background services<br/>payment expiry, e-mail outbox, session cleanup]
        sim[Gateway simulator]
    end
    db[(SQL Server 2022)]
    files[(Upload folder<br/>product images)]
    mail[(Mail folder)]
    spa -->|HTTPS, same origin| static
    spa -->|HTTPS JSON, bearer token| api
    api --> db
    api --> files
    jobs --> db
    jobs --> mail
    sim -->|signed POST| api
```

Serving the SPA and the API from **one origin** removes the need for CORS and lets the refresh cookie be `SameSite=Strict`. In development the Angular dev server proxies `/api` to the backend, so the browser still sees one origin.

## Backend components and dependency direction

```mermaid
flowchart TB
    Api[ECommerce.Api<br/>HTTP endpoints, auth, errors, composition root]
    App[ECommerce.Application<br/>use cases, DTOs, interfaces it needs]
    Dom[ECommerce.Domain<br/>entities, rules, state machines, money]
    Inf[ECommerce.Infrastructure<br/>EF Core, Identity, files, e-mail, gateway]
    Api --> App
    Api --> Inf
    Inf --> App
    Inf --> Dom
    App --> Dom
```

Arrows are project references. `Domain` references nothing. `Application` never references `Infrastructure`. `Api` references `Infrastructure` only to register it.

## Frontend components

```mermaid
flowchart TB
    shell[App shell and routing] --> store[features/storefront<br/>lazy]
    shell --> admin[features/admin<br/>lazy, Admin only]
    shell --> auth[features/auth<br/>lazy]
    store --> shared[shared/ui<br/>design system components]
    admin --> shared
    auth --> shared
    store --> core[core<br/>session, HTTP, language, theme, errors]
    admin --> core
    auth --> core
```

Features never import each other. `shared` knows nothing about features or the API.

## Request flow

```mermaid
sequenceDiagram
    participant B as Angular
    participant M as API pipeline
    participant H as Use case handler
    participant D as Domain
    participant S as SQL Server
    B->>M: POST /api/v1/orders (token, Idempotency-Key)
    M->>M: correlation id, rate limit, validate token and session
    M->>H: request DTO
    H->>S: begin transaction, lock, load
    H->>D: calculate and decide
    H->>S: write, commit
    H-->>M: result
    M-->>B: 201 JSON or Problem Details
```

## Qualities and how they are met

| Quality | Approach |
|---|---|
| Data integrity | One transaction per use case, locks and conditional updates, database constraints ([transaction strategy](../database/TRANSACTION_STRATEGY.md)) |
| Security | Server-side authorization and ownership on every endpoint ([security](../security/SECURITY_ARCHITECTURE.md)) |
| Maintainability | Feature folders inside four projects; dependency direction checked by a test |
| Testability | Domain without I/O; time injected through `TimeProvider`; real SQL Server for integration tests |
| Performance | Projections, indexes per query, lazy-loaded routes ([targets](../testing/QUALITY_GATES.md)) |

## Limits chosen on purpose

One instance of the application is assumed. The expiry job would be safe with more than one, but the e-mail outbox could send a message twice, and rate limiting and the simulator's delayed notifications are in memory and are not shared. No cache server, queue, container platform or second service.
