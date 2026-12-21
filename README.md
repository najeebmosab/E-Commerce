# e-ecommerc

A full-stack e-commerce application for a single store with one warehouse: a customer **storefront** and an **administration** area on one REST API and one SQL Server database. It is a portfolio project, built stage by stage with its requirements, design, architecture, security review and test reports kept in the repository.

> **Not production software.** Payments are a clearly labelled **sandbox** (no real money, no real provider), e-mail is written to files, and several quality targets and manual checks are recorded as open in [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Nothing is deployed.

| Storefront (English, light) | Product page (Arabic, dark, phone) |
|---|---|
| ![Product list](docs/screenshots/storefront-products-en-light.png) | ![Product, Arabic](docs/screenshots/product-ar-dark-phone.png) |
| **Checkout** | **Administration dashboard** |
| ![Checkout](docs/screenshots/checkout-en-light.png) | ![Dashboard](docs/screenshots/admin-dashboard-en-light.png) |

Screens are shown with invented demo data. The application is available in **English, Arabic and Hebrew** (right-to-left where needed), in a **light and a dark theme**, from 320 px phones to wide desktops.

## What it does

**Storefront (guests and customers)**
- Browse, filter and search a catalog of categories, brands, products and variants with options and pictures.
- Guest cart that follows the visitor, merges into the account at sign-in, and survives language changes.
- Accounts: register, sign in, password recovery, profile, address book.
- Checkout with prices calculated **by the server** (the browser sends no price): delivery fee, tax, coupons, cash on delivery or sandbox electronic payment.
- Order history, cancellation while allowed, and a demonstration invoice.

**Administration (administrators only)**
- Dashboard: revenue, refunds, orders, low stock, best sellers, a 7/30-day chart (drawn in SVG, with a table view).
- Catalog: categories, brands, products, variants, options, picture upload (checked, re-encoded and resized).
- Inventory: stock per variant, adjustments with a reason, movement history.
- Orders and coupons: fulfilment steps, cancellation, simulated refunds, coupon rules and limits.
- Customers (deactivate and reactivate, with sessions revoked), store settings (delivery fee, tax, e-mail switches), and an activity log of administrator actions.

**Roles:** *Guest* (not signed in), *Customer*, *Admin*. Nobody can register as an administrator; there is no default account.

## Technology

Angular 21 (standalone components, signals) · Bootstrap 5.3 and ng-bootstrap · ASP.NET Core 10 Web API · Entity Framework Core 10 · SQL Server 2022 · xUnit v3, Vitest, Playwright and axe. [Versions and compatibility](docs/architecture/TECHNOLOGY_STACK.md).

## Architecture in short

```
Browser (Angular SPA) ──HTTPS/JSON──▶ ASP.NET Core API ──EF Core──▶ SQL Server
                                        │ Controllers (HTTP only)
                                        │ Application (use cases, DTOs, validation)
                                        │ Domain (rules, no dependencies)
                                        └ Infrastructure (EF Core, Identity, images, payments, e-mail)
```

- **Pragmatic Clean Architecture**: Domain depends on nothing; Application on Domain; Infrastructure and Api on both. An architecture test enforces it.
- **The server is authoritative**: prices, totals, stock and coupon use are computed and checked in transactions with a fixed lock order (user, cart, order, stock by variant id, coupon); stock and coupon counters change only through one writer each.
- **Authentication**: short-lived access token in memory, rotating refresh token in an `HttpOnly` cookie, CSRF header and origin check on cookie endpoints, lockout, rate limits.
- **Sandbox payment**: the simulator plays a gateway and posts **HMAC-SHA256 signed** notifications to the API; the API checks signature, time window, replay, amount and currency. A late or duplicate success never changes a finished order; it is flagged for an administrator to refund once.
- Decisions: [ADR-001 to ADR-010](docs/architecture/adr/README.md). Overview: [docs/architecture/README.md](docs/architecture/README.md). API: [docs/api/API_ENDPOINTS.md](docs/api/API_ENDPOINTS.md), [openapi.yaml](docs/api/openapi.yaml).

## Requirements

Windows, .NET SDK 10.0.300 or later 10.0 (see `backend/global.json`), Node.js 24 (or 22.12+), PowerShell 7, and a local SQL Server 2022 that accepts Windows authentication. The scripts and tests are written for Windows; the application itself is cross-platform.

## First-time setup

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

### User secrets and configuration keys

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

## First administrator

Nobody can register as an administrator, and there is no default account or password in this repository. Choose an e-mail and a password of at least 12 characters, then run once from `backend/`:

```powershell
dotnet user-secrets set "Bootstrap:AdminEmail" "<your e-mail>" --project src/ECommerce.Api
dotnet user-secrets set "Bootstrap:AdminPassword" "<a long password>" --project src/ECommerce.Api
dotnet run --project src/ECommerce.Api -- seed-admin
dotnet user-secrets remove "Bootstrap:AdminPassword" --project src/ECommerce.Api
```

It creates the account only if no administrator exists, and never changes an existing one. Customers register through the storefront.

## Run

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

## Build and test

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
| README pictures | in `e2e/`: `SHOTS=1 npx playwright test screenshots-readme` |

Integration tests create their own `ECommerce_Test_*` database and drop it afterwards; end-to-end tests rebuild `ECommerce_Test_E2E`. Neither touches `ECommerce_Dev`. To use another server, set `ECOMMERCE_TEST_SQLSERVER` to a connection string without a database name. The suites are heavy for an 8 GB machine: run one step at a time, as `test.ps1` does. Test results and their limits: [Stage 09 test report](docs/reports/STAGE_09_TEST_REPORT.md).

## Security notes

Hashed passwords (PBKDF2, 210,000 iterations), rotating refresh tokens with reuse detection, lockout, CSRF and origin checks, a Content-Security-Policy without inline script, rate limits per endpoint, server-side validation of every request, ownership checks on every customer resource, upload checking and re-encoding, signed and replay-protected payment notifications, an audit trail for administrator actions, and no secrets in the repository (history scanned). Reviews and tests: [security architecture](docs/security/SECURITY_ARCHITECTURE.md), [threat model](docs/security/THREAT_MODEL.md), [Stage 09 security report](docs/reports/STAGE_09_SECURITY_REVIEW_REPORT.md). One accepted development-tooling advisory: [SE-001](docs/security/SECURITY_EXCEPTIONS.md). Report a problem by opening an issue without exploit details.

**The sandbox payment is a demonstration.** It must never be presented as, or connected to, real card handling.

## Known limitations

Short version: loading speed on product pages misses its target (about 4 s largest paint), sign-in speed on a small laptop, no real payment or e-mail, Arabic and Hebrew not reviewed by native speakers, no screen-reader or real-device testing, Chromium-first testing, not claimed WCAG-compliant. Full list: **[KNOWN_ISSUES.md](KNOWN_ISSUES.md)**.

## Deployment prerequisites

Nothing here has been deployed. A host would need, at least:

1. HTTPS, and forwarded-header configuration so that rate limiting sees client addresses behind a proxy.
2. Secrets from the host's secret store (`Auth__SigningKey`, `Payments__GatewaySecret`, connection string); the sandbox simulator **off**.
3. Separate SQL logins: one to apply migrations, one for runtime without rights to alter the schema or delete audit rows.
4. A real e-mail sender and a real payment provider (with its own signing secret and address allow-list) if either is wanted.
5. Backups of the database **and** the uploaded pictures (`Storage:Folder`); the SkiaSharp native library working on the host's operating system.
6. Serving the built frontend (with `3rdpartylicenses.txt`), revalidating or renaming the `i18n/**` files per release, and `AllowedHosts` set.
7. Re-measuring sign-in, blocking time and largest paint there, and reassessing [SE-001](docs/security/SECURITY_EXCEPTIONS.md).

## Troubleshooting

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

## Layout

```
backend/    ASP.NET Core solution: src/ (Api, Application, Domain, Infrastructure), tests/
frontend/   Angular application
e2e/        Playwright tests (Chromium; Firefox and WebKit smoke)
tools/      Reconciliation SQL, performance measurement, demo catalog
docs/       Requirements, design, architecture, security, reports, screenshots
```

## Documentation

| Document | Content |
|---|---|
| [Product scope](docs/product/PRODUCT_SCOPE.md), [requirements](docs/product/FUNCTIONAL_REQUIREMENTS.md), [business rules](docs/product/BUSINESS_RULES.md), [acceptance criteria](docs/product/ACCEPTANCE_CRITERIA.md), [out of scope](docs/product/OUT_OF_SCOPE.md) | What the product must do |
| [Architecture index](docs/architecture/README.md), [database](docs/database/DATABASE_ARCHITECTURE.md), [data dictionary](docs/database/DATA_DICTIONARY.md) | How it is built |
| [Security](docs/security/SECURITY_ARCHITECTURE.md), [authorization matrix](docs/security/AUTHORIZATION_MATRIX.md), [test plan](docs/security/SECURITY_TEST_PLAN.md), [exceptions](docs/security/SECURITY_EXCEPTIONS.md) | Controls and open items |
| [Design system](docs/design/final/DESIGN_SYSTEM.md), [components](docs/design/final/COMPONENT_CATALOG.md) | Approved design |
| [Roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md), [Stage 09 plan](docs/implementation/STAGE_09_PLAN.md), [reports](docs/reports/) | How the work was staged and verified |
| [Performance findings](docs/reports/PERFORMANCE_FINDINGS.md), [portfolio readiness](docs/reports/STAGE_09_PORTFOLIO_READINESS.md) | Measurements and the final assessment |
| [Decisions](DECISIONS.md), [status](PROJECT_STATUS.md), [next tasks](NEXT_TASKS.md), [handoff](docs/handoff/MAIN_AGENT_HANDOFF.md) | Project record |

## Licence

[MIT](LICENSE), copyright (c) 2026 Mosab Najeeb. Fonts are self-hosted under the SIL Open Font License ([licences](frontend/public/fonts-licenses/)); other third-party components: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
