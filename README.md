# Tessel — a full-stack e-commerce portfolio project

[![CI](https://github.com/najeebmosab/E-Commerce/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/najeebmosab/E-Commerce/actions/workflows/ci.yml) [![Security](https://github.com/najeebmosab/E-Commerce/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/najeebmosab/E-Commerce/actions/workflows/security.yml) ![Status](https://img.shields.io/badge/status-portfolio%20demonstration-blue) ![License](https://img.shields.io/badge/license-MIT-green) ![.NET](https://img.shields.io/badge/.NET-10-512BD4) ![Angular](https://img.shields.io/badge/Angular-21-DD0031) ![SQL Server](https://img.shields.io/badge/SQL%20Server-2022-CC2927)

A complete online store for **one shop with one warehouse**: a customer **storefront** and an **administration area**, on one REST API and one SQL Server database. It was built stage by stage as an engineering exercise: requirements, design, architecture, security review, automated tests and measured performance are all kept in this repository.

> **This is a portfolio demonstration, not a production-ready commercial platform.** Payments are a clearly labelled **sandbox** (no real money, no real provider), e-mail is written to files, it has never been deployed, and its measured limits are listed honestly [below](#known-limitations-and-honest-scope) and in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

**Name note:** the repository is called `E-Commerce`; the storefront brand shown in the application and screenshots is "Tessel", a made-up name.

## Screenshots

> **All data shown is synthetic.** The pictures come from the running application against a local demonstration database holding **one year of fictional trading**: 100 made-up customers (all `example.com` addresses), 500 made-up orders, 15 coupons, sandbox payments, invoices, refunds and stock movements. There are **no real customers, no real orders, no real payments and no revenue**; the figures are not business results. How it was produced and checked: [Business simulation](docs/business-workflows/BUSINESS_SIMULATION.md).

| Storefront | Product page |
|---|---|
| ![Home page](docs/screenshots/storefront/home-en-light-1440.webp) | ![Product page](docs/screenshots/storefront/product-en-light-1440.webp) |
| **Catalog** | **Checkout** (server-calculated totals) |
| ![Catalog](docs/screenshots/storefront/catalog-en-light-1440.webp) | ![Checkout](docs/screenshots/storefront/checkout-en-light-1440.webp) |

| Customer order tracking | Dark theme, desktop | Arabic (RTL), phone |
|---|---|---|
| ![Order page](docs/screenshots/account/order-delivered-en-light-1440.webp) | ![Catalog in dark theme](docs/screenshots/storefront/catalog-en-dark-1440.webp) | ![Product in Arabic](docs/screenshots/storefront/product-ar-light-390.webp) |

| Hebrew (RTL, dark) | Arabic catalog (RTL) |
|---|---|
| ![Hebrew home](docs/screenshots/storefront/home-he-dark-1440.webp) | ![Arabic catalog](docs/screenshots/storefront/catalog-ar-light-1440.webp) |

| Administration: overview | Administration: orders |
|---|---|
| ![Admin overview](docs/screenshots/admin/dashboard-en-light-1440.webp) | ![Admin orders](docs/screenshots/admin/orders-en-light-1440.webp) |
| **Administration: inventory** | **Administration: coupons** |
| ![Admin inventory](docs/screenshots/admin/inventory-en-light-1440.webp) | ![Admin coupons](docs/screenshots/admin/coupons-en-light-1440.webp) |

| Administration on a phone | Administration in Arabic (RTL, dark) |
|---|---|
| ![Admin on a phone](docs/screenshots/admin/dashboard-en-light-390.webp) | ![Admin orders in Arabic](docs/screenshots/admin/orders-ar-dark-1440.webp) |

**Every page, in every language and theme:** [Visual showcase](docs/visual-showcase/README.md) (169 screenshots, English, Arabic and Hebrew, light and dark, desktop to phone). **How to use it:** [User guide](docs/user-guide/README.md). **How the shop works:** [Business workflows](docs/business-workflows/README.md). Capture method and masking: [docs/screenshots](docs/screenshots/README.md).

> The pictures under [`docs/design/`](docs/design/) are **design prototypes** (static mock-ups made before the application existed), not screenshots of the implemented application.

## What it does

**Storefront (guests and customers)**
- Browse, filter and search a catalog of categories, brands, products and variants (options, pictures, stock).
- A guest cart that follows the visitor, merges into the account at sign-in and survives language changes.
- Accounts: register, sign in, password recovery, profile, address book.
- Checkout where **the server calculates every price** (the browser sends no price): delivery fee, tax, coupons, cash on delivery or sandbox electronic payment.
- Order history, cancellation while allowed, and a demonstration invoice.

**Administration (administrators only)**
- Dashboard: net sales, collected money, refunds, orders, low stock, best sellers, a 7/30-day chart (drawn in SVG, with a table alternative).
- Catalog: categories, brands, products, variants, options and pictures (uploads are checked, re-encoded and resized).
- Inventory: stock per variant, adjustments with a reason, full movement history.
- Orders and coupons: fulfilment steps, cancellation, simulated refunds, coupon rules and limits.
- Customers (deactivate and reactivate, which revokes their sessions), store settings (delivery fee, tax, e-mail switches) and an audit log of administrator actions.

**Roles:** *Guest*, *Customer*, *Admin*. Nobody can register as an administrator and there is no default account.

**Languages and layout:** English, Arabic and Hebrew, with full right-to-left mirroring for Arabic and Hebrew; light and dark themes; layouts from 320 px phones to wide desktops. Translations were produced for this project and **have not been reviewed by native speakers** (see limitations).

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Angular 21 (standalone components, signals), Bootstrap 5.3, ng-bootstrap, ngx-translate, self-hosted fonts |
| Backend | ASP.NET Core 10 Web API, Entity Framework Core 10, ASP.NET Core Identity, JWT bearer authentication |
| Database | SQL Server 2022 (EF Core migrations, constraints, a sequence for order numbers) |
| Imaging | SkiaSharp (upload validation, re-encoding, responsive sizes) |
| Tests | xUnit v3 (unit and integration against real SQL Server), Vitest, Playwright, axe-core |

Versions and compatibility: [TECHNOLOGY_STACK.md](docs/architecture/TECHNOLOGY_STACK.md).

## Architecture

```
Browser (Angular SPA) ──HTTPS/JSON──▶ ASP.NET Core API ──EF Core──▶ SQL Server
                                        │ Api            controllers (HTTP only), auth, middleware
                                        │ Application    use-case contracts, DTOs, validation
                                        │ Domain         rules and state machines, no dependencies
                                        └ Infrastructure EF Core, Identity, images, payments, e-mail
```

- **Pragmatic Clean Architecture:** Domain depends on nothing, Application on Domain, Infrastructure and Api on both. A unit test enforces the direction.
- **The server is authoritative:** prices, totals, stock and coupon use are computed and checked inside database transactions.
- **One instance by design:** the rate limiter, the catalog cache and the sandbox simulator's delayed notifications live in process memory.

Six verified diagrams (system, frontend/backend, database, authentication, checkout and inventory, caching) are in **[docs/architecture/DIAGRAMS.md](docs/architecture/DIAGRAMS.md)**. Design documents: [architecture index](docs/architecture/README.md), [database](docs/database/DATABASE_ARCHITECTURE.md), [ADR-001 to ADR-010](docs/architecture/adr/README.md), [API reference](docs/api/API_ENDPOINTS.md) and [openapi.yaml](docs/api/openapi.yaml).

## Authentication, authorization and security

- **Sign-in:** PBKDF2 password hashing (210,000 iterations), lockout after 5 failures for 15 minutes, and a decoy hash so unknown e-mails cost the same time.
- **Tokens:** a 10-minute access token kept **in memory only**; a rotating refresh token in an `HttpOnly`, `SameSite=Strict` cookie (only its hash is stored), reuse detection that revokes the session, and an `X-CSRF` header plus `Origin` check on cookie endpoints. A revoked session or a deactivated account stops working at once, not at token expiry.
- **Authorization:** server-side `Admin` and `Customer` policies on every endpoint; customer data is filtered by the caller's id, so another customer's order is simply "not found".
- **Input and output:** server-side validation, unknown JSON members refused (no mass assignment), a Content-Security-Policy without inline script, upload checking and re-encoding.
- **Abuse limits:** per-address and per-endpoint rate limits (sign-in, recovery, quotes, orders, uploads).
- **Payments (sandbox):** the simulator posts **HMAC-SHA256-signed** notifications; the API verifies signature, time window, replay, amount and currency. The simulator is refused in Production.
- **Auditing:** an audit trail of administrator actions and security events.
- **Repository hygiene:** no secrets in the repository or its history (scanned with Gitleaks, see the [Gate 1 report](docs/handoff/PHASE_06_GATE_1_REPORT.md)).

Details: [security architecture](docs/security/SECURITY_ARCHITECTURE.md), [threat model](docs/security/THREAT_MODEL.md), [authorization matrix](docs/security/AUTHORIZATION_MATRIX.md), [Stage 09 security report](docs/reports/STAGE_09_SECURITY_REVIEW_REPORT.md), the one accepted dependency advisory [SE-001](docs/security/SECURITY_EXCEPTIONS.md), and [SECURITY.md](SECURITY.md) for reporting a problem.

## Inventory, checkout and order management

- **Placing an order is one transaction** with a fixed lock order (user, cart, order, stock by ascending variant id, coupon) so concurrent checkouts cannot deadlock.
- **No overselling:** stock changes through one writer, a conditional `UPDATE ... WHERE Quantity + change >= 0`, backed by a database `CHECK` constraint. Every change is a row in the stock-movement history.
- **No double orders:** a required `Idempotency-Key` plus a request hash; a retry returns the original order, a changed payload is rejected.
- **No stale or tampered prices:** the browser sends only the total it was shown; if the server's total differs, the order is refused with `total_changed` and a fresh quote.
- **Coupons** are redeemed by a conditional update that re-checks validity, type, value and usage limit.
- **Electronic payment** starts as `PendingPayment` with a 30-minute window; a background service cancels expired orders and returns the stock. A late or duplicate "success" never changes a finished order: it is flagged for an administrator to refund once.
- **Orders are snapshots:** address, seller, customer, product names, SKU and price are copied, so later catalog edits never rewrite history.
- **E-mail** goes through an outbox with a lease; delivery is **at least once**, not exactly once.

Workflow and state machines: [BUSINESS_WORKFLOWS.md](docs/architecture/BUSINESS_WORKFLOWS.md), [STATE_MACHINES.md](docs/architecture/STATE_MACHINES.md), [TRANSACTION_STRATEGY.md](docs/database/TRANSACTION_STRATEGY.md).

## Engineering decisions and challenges

| Challenge | Decision | Where |
|---|---|---|
| Keeping stock correct under concurrency | Conditional single-statement updates, fixed lock order, idempotency keys, and a read-only reconciliation query over orders, stock and payments (33 of 33 rules passed after the 120-minute soak) | [DIAGRAMS.md §5](docs/architecture/DIAGRAMS.md#5-checkout-and-inventory-consistency), [`tools/reconciliation`](tools/reconciliation/) |
| The catalog was database-bound (about 260-310 requests/s) | Found the cause with query plans (one aggregate was 70% of each request), rewrote the list query, added a small bounded, version-keyed output cache for anonymous catalog reads only | [PERFORMANCE_AUDIT.md](docs/performance/PERFORMANCE_AUDIT.md) |
| Cached prices must never reach checkout | Cart, quote and order services always read the database; a test proves checkout charges the database price while the cache still shows the old one | `CatalogCacheTests` |
| Short-lived tokens with safe refresh | Rotating refresh tokens with reuse detection, a 10-second window for the legitimate parallel-refresh case, Web Locks to avoid parallel refreshes in the browser | [AUTHENTICATION_FLOWS.md](docs/security/AUTHENTICATION_FLOWS.md) |
| Three languages including two RTL ones | Logical CSS properties, per-language translation rows, runtime language switching, automated checks that every key exists and layouts mirror | [LOCALIZATION_ARCHITECTURE.md](docs/architecture/LOCALIZATION_ARCHITECTURE.md) |
| Dependency advisories in build tooling | Pinned with npm `overrides` plus compatibility checks; recorded as "mitigated, risk accepted, not remediated upstream" rather than claimed fixed | [DEPENDENCY_OVERRIDES.md](docs/security/DEPENDENCY_OVERRIDES.md) |
| An honest record of decisions | Every owner decision, accepted limitation and rejected option is written down | [DECISIONS.md](DECISIONS.md) |

## Verified testing and performance results

Everything below was measured on one development laptop (4 cores, about 8 GB of memory, SQL Server, API and load generator sharing it) against synthetic data, on application revision `57b09ed`. **They are engineering measurements, not production figures or capacity promises.**

| Area | Result | Evidence |
|---|---|---|
| Backend tests | 502 passed, 0 failed (45 unit, 457 integration on real SQL Server) | [audit §17.1](docs/performance/PERFORMANCE_AUDIT.md) |
| Frontend unit tests | 249 passed | [audit §17.3](docs/performance/PERFORMANCE_AUDIT.md) |
| End-to-end (Chromium) | 400 passed, 15 opt-in tests skipped, 0 failed | [Stage 09 test report](docs/reports/STAGE_09_TEST_REPORT.md) |
| Firefox / WebKit | Firefox smoke 59 of 60 (one intermittent test); WebKit **environment-limited** (not claimed as passing) | same report |
| Data consistency | Reconciliation of orders, stock and payments: 33 of 33 rules after the 120-minute soak, over about 242,000 orders | [audit §17](docs/performance/PERFORMANCE_AUDIT.md) |
| Endurance | 120 minutes at 60 concurrent users: 0 server errors (5xx), 0 unauthorised (401), 0 rate-limited (429), 0 timeouts | audit §17 |
| Cached catalog reads | About 5,500 requests/s, p95 26-205 ms, on a workload of about 570 distinct URLs: **mostly cache hits** | audit §3 |
| Uncached worst case | 370-410 requests/s, p95 about 515 ms at 100 users (every URL unique) | audit §3 |

**Accepted limitations (not hidden):** mobile Largest Contentful Paint 3.7-4.5 s against a 2.5 s target and Total Blocking Time 200-550 ms (the app is client-rendered); the admin order list under saturated load p95 0.8-1.4 s against a 500 ms target on 200k+ orders; one instance only; at-least-once e-mail; a long-run handle-count trend that is **INCONCLUSIVE**; shipped rate limits were exercised from a single address only. See [DEC-109](DECISIONS.md) and [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

### Continuous integration

GitHub Actions workflows are included (backend build and tests on a throw-away SQL Server container, frontend lint, tests, build and the approved dependency-override checks, a Gitleaks secret scan, and a separate scheduled Playwright Chromium suite). They run on every push and pull request; the latest runs of the CI and Security workflows on `main` succeeded (see the badges above for the current state). Optional Firefox and WebKit smoke runs are manual and are **not** a claim of cross-browser support. See [docs/testing/CI_PIPELINE.md](docs/testing/CI_PIPELINE.md).

## Local installation

### Requirements

Windows, .NET SDK 10.0.300 or later 10.0 (see `backend/global.json`), Node.js 24 (or 22.12+), PowerShell 7, and a local SQL Server 2022 that accepts Windows authentication. The scripts and tests are written for Windows; the application itself is cross-platform.

### First-time setup

Run from the repository root, in order. **Never commit any value you set with `user-secrets`.**

```powershell
# Backend
cd backend
dotnet tool restore
dotnet restore ECommerce.sln --locked-mode
dotnet user-secrets set "ConnectionStrings:Default" "Server=localhost;Database=ECommerce_Dev;Integrated Security=True;Encrypt=True;TrustServerCertificate=True" --project src/ECommerce.Api
$key = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
dotnet user-secrets set "Auth:SigningKey" $key --project src/ECommerce.Api                   # signs access tokens
$gateway = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
dotnet user-secrets set "Payments:GatewaySecret" $gateway --project src/ECommerce.Api       # signs sandbox payment notifications, at least 32 characters
dotnet ef database update --project src/ECommerce.Infrastructure --startup-project src/ECommerce.Api   # creates ECommerce_Dev
dotnet run --project src/ECommerce.Api -- seed-reference      # two roles and the store settings; safe to repeat
dotnet run --project src/ECommerce.Api -- seed-demo           # optional: an invented catalog, only if there is none
dotnet run --project src/ECommerce.Api -- expand-demo         # optional: 141 more demo products (tools/demo-catalog/README.md)
dotnet dev-certs https --trust                                # only if the HTTPS certificate is not trusted yet

# Frontend and end-to-end tests
cd ..\frontend
npm ci
cd ..\e2e
npm ci
npx playwright install chromium          # add firefox webkit to run the cross-browser smoke tests
cd ..
```

Before the first `database update`, check that no other project already uses a database called `ECommerce_Dev` on your server.

#### User secrets and configuration keys

| Key | Needed | What |
|---|---|---|
| `ConnectionStrings:Default` | Always | SQL Server connection string |
| `Auth:SigningKey` | Always | Base64 key, at least 32 bytes; the API will not start without it |
| `Payments:GatewaySecret` | Always | At least 32 characters; the API will not start without it |
| `Bootstrap:AdminEmail`, `Bootstrap:AdminPassword` | Only for `seed-admin` | See below; remove the password afterwards |
| `ForwardedHeaders:KnownProxies`, `ForwardedHeaders:KnownNetworks` | Behind a reverse proxy | Comma separated proxy addresses / CIDR ranges whose `X-Forwarded-For` and `X-Forwarded-Proto` are trusted (one hop). Unset = headers ignored and every visitor of the proxy shares one rate-limit partition. |
| `Payments:SimulatorEnabled` | Development only | On in `appsettings.Development.json`; **the API refuses to start with it on in Production** |
| `Email:Folder`, `Storage:Folder` | Optional | Where `.eml` files and uploaded pictures go (defaults under `App_Data/`) |
| `Email:OutboxLeaseSeconds`, `Email:OutboxSweepSeconds` | Optional | Outbox lease (default 300 s, clamped to 30-3600 s in Production) and sweep interval (default 15 s). Delivery is at least once, not exactly once |
| `Cors:AllowedOrigins`, `Auth:PublicBaseUrl`, `Payments:PublicBaseUrl` | Per environment | Set for development in `appsettings.Development.json` |

In a host, the same keys are environment variables with `__` instead of `:` (for example `Payments__GatewaySecret`).

### First administrator

Nobody can register as an administrator, and there is no default account or password in this repository. Choose an e-mail and a password of at least 12 characters, then run once from `backend/`:

```powershell
dotnet user-secrets set "Bootstrap:AdminEmail" "<your e-mail>" --project src/ECommerce.Api
dotnet user-secrets set "Bootstrap:AdminPassword" "<a long password>" --project src/ECommerce.Api
dotnet run --project src/ECommerce.Api -- seed-admin
dotnet user-secrets remove "Bootstrap:AdminPassword" --project src/ECommerce.Api
```

It creates the account only if no administrator exists, and never changes an existing one. Customers register through the storefront.

### Run

Two terminals, API first.

```powershell
dotnet run --project backend/src/ECommerce.Api     # https://localhost:7080
npm --prefix frontend start                        # http://localhost:4200
```

| Address | What |
|---|---|
| http://localhost:4200 | Storefront |
| http://localhost:4200/admin | Administration (administrators) |
| http://localhost:4200/dev/gallery | Shared components (development build only) |
| https://localhost:7080/api/v1/health | API and database status; `/health/live` and `/health/ready` for probes |
| https://localhost:7080/openapi/v1.json | The implemented API description (development only) |

**Try the sandbox payment:** sign in as a customer, add an item, check out with *Electronic payment*, and choose an outcome on the simulator page (success, failure, duplicate charge, and so on). **E-mails** (order confirmations, password reset) are written as `.eml` files under `backend/src/ECommerce.Api/App_Data/mail/`; open the newest one.

### Build and test

```powershell
./test.ps1              # everything, one step at a time: backend, frontend, end-to-end
./test.ps1 -SkipE2E
```

| Task | Command |
|---|---|
| Build backend | `dotnet build backend/ECommerce.sln` |
| Backend tests | in `backend/`: `dotnet test --solution ECommerce.sln` |
| Backend coverage | in `backend/`: `dotnet test --solution ECommerce.sln --coverlet --coverlet-output-format cobertura` |
| Frontend lint, tests | `npm --prefix frontend run lint`, `npm --prefix frontend test` |
| Frontend coverage | in `frontend/`: `npx ng test --coverage` |
| Build frontend | `npm --prefix frontend run build` |
| End-to-end (Chromium) | in `e2e/`: `npx playwright test --grep-invert screenshot` (starts its own servers; ports 7080 and 4200 must be free) |
| Firefox / WebKit smoke | in `e2e/`: `npx playwright test --config playwright.browsers.config.ts --project=firefox`, and the same with `--project=webkit` after setting `E2E_WEB_HTTPS=1` (WebKit refuses a `Secure` cookie over plain `http://localhost`, so its sessions need the dev server on HTTPS). Results and limits: [test report](docs/reports/STAGE_09_TEST_REPORT.md) |
| Production build checks | build the frontend, then in `e2e/`: `npx playwright test --config playwright.production.config.ts` |
| Reconciliation of orders, stock, payments | `tools/reconciliation/reconcile-orders.sql` (read-only) |
| Speed measurement | `tools/performance/`, on a throwaway database |
| README pictures | `node tools/business-simulation/capture-showcase.mjs` against the running app (see [docs/screenshots](docs/screenshots/README.md)) |

Integration tests create their own `ECommerce_Test_*` database and drop it afterwards; end-to-end tests rebuild `ECommerce_Test_E2E`. Neither touches `ECommerce_Dev`. To use another server, set `ECOMMERCE_TEST_SQLSERVER` to a connection string without a database name. The suites are heavy for an 8 GB machine: run one step at a time, as `test.ps1` does. Test results and their limits: [Stage 09 test report](docs/reports/STAGE_09_TEST_REPORT.md).

### Troubleshooting

| Problem | Fix |
|---|---|
| "ConnectionStrings:Default is missing" | Run the `user-secrets` command above. |
| "Auth:SigningKey is missing or too short" or "Payments:GatewaySecret is missing" | Run the signing key and gateway secret lines of the setup. |
| End-to-end tests say a port is already used | Stop the API and dev server you started; the tests need ports 7080 and 4200. |
| The page says the database is unavailable | Check that SQL Server runs and that `database update` was applied. |
| The page says the server cannot be reached | Start the API; the dev server forwards `/api` to `https://localhost:7080`. |
| Browser warns about the API certificate | `dotnet dev-certs https --trust` |
| `npm install <package>` fails with `Cannot read properties of null (reading 'edgesOut')` | A bug in npm 11.2. `npm ci` is unaffected. To change dependencies use `npx npm@11.6.2 install ...`. |
| Git reports "dubious ownership" | If you trust the folder: `git config --global --add safe.directory <path>` |


## Documentation navigation

Start with the **[documentation map](docs/README.md)**, which separates public-facing documents from internal engineering records. Shortcuts:

| I want to... | Read |
|---|---|
| Understand the product | [Scope](docs/product/PRODUCT_SCOPE.md), [requirements](docs/product/FUNCTIONAL_REQUIREMENTS.md), [business rules](docs/product/BUSINESS_RULES.md), [out of scope](docs/product/OUT_OF_SCOPE.md) |
| See how it is built | [Diagrams](docs/architecture/DIAGRAMS.md), [architecture index](docs/architecture/README.md), [database](docs/database/DATABASE_ARCHITECTURE.md), [data dictionary](docs/database/DATA_DICTIONARY.md), [API](docs/api/API_ENDPOINTS.md) |
| Check security | [Security architecture](docs/security/SECURITY_ARCHITECTURE.md), [threat model](docs/security/THREAT_MODEL.md), [SECURITY.md](SECURITY.md) |
| Check quality and speed | [Test strategy](docs/testing/TEST_STRATEGY.md), [Stage 09 test report](docs/reports/STAGE_09_TEST_REPORT.md), [performance audit](docs/performance/PERFORMANCE_AUDIT.md) |
| See honest limits | [KNOWN_ISSUES.md](KNOWN_ISSUES.md), [portfolio readiness](docs/reports/STAGE_09_PORTFOLIO_READINESS.md) |
| Follow the project history | [DECISIONS.md](DECISIONS.md), [roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md), [stage reports](docs/reports/) |
| Contribute | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Repository layout

```
backend/    ASP.NET Core solution: src/ (Api, Application, Domain, Infrastructure), tests/
frontend/   Angular application
e2e/        Playwright tests (Chromium; Firefox and WebKit smoke) and the screenshot script
tools/      Reconciliation SQL, performance measurement tools, demo catalog
docs/       Product, architecture, security, testing, reports, performance evidence, design prototypes
```

## Known limitations and honest scope

- **Not production-ready and never deployed.** No claim is made about production capacity, availability or compliance.
- **Payments are simulated and e-mail goes to files.** No real card data may ever be handled by this code.
- **Client-side rendering:** mobile loading speed misses its target (LCP about 3.7-4.5 s).
- **Single instance** (in-memory rate limiter and cache); a multi-instance deployment would need shared state.
- **Hosting not included:** the API does not serve the Angular build; same-origin hosting behind a reverse proxy is a deployment task.
- **Quality checks still open:** Arabic and Hebrew not reviewed by native speakers; no screen-reader or real-device testing; not claimed WCAG-compliant; Chromium-first browser testing.
- **Single store, single warehouse, one currency (ILS)**; no carriers, regional tax, returns workflow or reviews ([out of scope](docs/product/OUT_OF_SCOPE.md)).

Full list: **[KNOWN_ISSUES.md](KNOWN_ISSUES.md)**.

### Deployment prerequisites

Nothing here has been deployed. A host would need, at least:

1. HTTPS, and forwarded-header configuration so that rate limiting sees client addresses behind a proxy.
2. Secrets from the host's secret store (`Auth__SigningKey`, `Payments__GatewaySecret`, connection string); the sandbox simulator **off**.
3. Separate SQL logins: one to apply migrations, one for runtime without rights to alter the schema or delete audit rows.
4. A real e-mail sender and a real payment provider (with its own signing secret and address allow-list) if either is wanted.
5. Backups of the database **and** the uploaded pictures (`Storage:Folder`); the SkiaSharp native library working on the host's operating system.
6. Serving the built frontend (with `3rdpartylicenses.txt`), revalidating or renaming the `i18n/**` files per release, and `AllowedHosts` set.
7. Re-measuring sign-in, blocking time and largest paint there, and reassessing [SE-001](docs/security/SECURITY_EXCEPTIONS.md).

## License

[MIT](LICENSE), copyright (c) 2026 Mosab Najeeb. Fonts are self-hosted under the SIL Open Font License ([licences](frontend/public/fonts-licenses/)); other third-party components: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
