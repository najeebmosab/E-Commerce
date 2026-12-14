# e-ecommerc

A compact full-stack e-commerce application: a customer storefront and an admin dashboard for a single store with one warehouse, backed by a shared REST API and database.

> **Status: Stages 01 to 04 are closed; Stage 05 (inventory) awaits review. Not ready for public deployment.** Accounts work, the catalog can be browsed and administered, and stock can be adjusted with a history. There is no cart and there are no orders yet. See [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Technology

Angular 21 · Bootstrap 5.3 and ng-bootstrap · ASP.NET Core 10 Web API · Entity Framework Core 10 · SQL Server 2022 · xUnit, Vitest, Playwright. Pragmatic Clean Architecture. [Versions and compatibility](docs/architecture/TECHNOLOGY_STACK.md).

## Requirements

Windows with .NET SDK 10.0.300 or later 10.0, Node.js 24 (or 22.12+), PowerShell 7, and a local SQL Server 2022 that accepts Windows authentication.

## First-time setup

Run from the repository root, in order.

```powershell
# Backend
cd backend
dotnet tool restore
dotnet restore ECommerce.sln --locked-mode
dotnet user-secrets set "ConnectionStrings:Default" "Server=localhost;Database=ECommerce_Dev;Integrated Security=True;Encrypt=True;TrustServerCertificate=True" --project src/ECommerce.Api
dotnet ef database update --project src/ECommerce.Infrastructure --startup-project src/ECommerce.Api   # creates ECommerce_Dev
dotnet run --project src/ECommerce.Api -- seed-reference      # two roles and the store settings; safe to repeat
dotnet run --project src/ECommerce.Api -- seed-demo           # optional: an invented catalog, only if there is none
dotnet run --project src/ECommerce.Api -- expand-demo         # optional: 141 more demo products (tools/demo-catalog/README.md)
$key = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
dotnet user-secrets set "Auth:SigningKey" $key --project src/ECommerce.Api   # signs access tokens; never commit it
dotnet dev-certs https --trust                                # only if the HTTPS certificate is not trusted yet

# Frontend and end-to-end tests
cd ..\frontend
npm ci
cd ..\e2e
npm ci
npx playwright install chromium
cd ..
```

Before the first `database update`, check that no other project already uses a database called `ECommerce_Dev` on your server.

## First administrator

Nobody can register as an administrator, and there is no default account. Choose an e-mail and a password of at least 12 characters, then run once from `backend/`:

```powershell
dotnet user-secrets set "Bootstrap:AdminEmail" "<your e-mail>" --project src/ECommerce.Api
dotnet user-secrets set "Bootstrap:AdminPassword" "<a long password>" --project src/ECommerce.Api
dotnet run --project src/ECommerce.Api -- seed-admin
dotnet user-secrets remove "Bootstrap:AdminPassword" --project src/ECommerce.Api
```

It creates the account only if no administrator exists, and never changes an existing one.

## Run

Two terminals, API first.

```powershell
dotnet run --project backend/src/ECommerce.Api     # https://localhost:7080
```

```powershell
npm --prefix frontend start                        # http://localhost:4200
```

| Address | What |
|---|---|
| http://localhost:4200 | Storefront home |
| http://localhost:4200/dev/gallery | Every shared component (development build only) |
| http://localhost:4200/sign-in | Sign in (customers and administrators); also `/register`, `/forgot-password` |
| http://localhost:4200/profile | The signed-in account |
| http://localhost:4200/admin | Administration, administrators only (no features yet) |
| https://localhost:7080/api/v1/health | API and database status |
| https://localhost:7080/health/live, `/health/ready` | Liveness and readiness probes |
| https://localhost:7080/openapi/v1.json | Description of the **implemented** API (development only) |

The planned API is [docs/api/openapi.yaml](docs/api/openapi.yaml). Implemented today: `/health`, `/auth/*`, `/me` and `/me/password`.

Password-reset e-mails are not sent anywhere: in development each one is written as an `.eml` file under `backend/src/ECommerce.Api/App_Data/mail/`. Open the newest file and follow its link.

## Build and test

```powershell
./test.ps1              # everything: backend, frontend, end-to-end
./test.ps1 -SkipE2E
```

| Task | Command |
|---|---|
| Build backend | `dotnet build backend/ECommerce.sln` |
| Backend tests | in `backend/`: `dotnet test --solution ECommerce.sln` |
| Build frontend | `npm --prefix frontend run build` |
| Frontend tests, lint | `npm --prefix frontend test`, `npm --prefix frontend run lint` |
| End-to-end tests | in `e2e/`: `npx playwright test` (starts its own servers; stop yours first) |
| Check the production build | build the frontend, then in `e2e/`: `npx playwright test --config playwright.production.config.ts` |
| Catalog screenshots | in `e2e/`, by itself: `SHOTS=1 npx playwright test screenshots-stage-04` |
| Inventory screenshots | in `e2e/`, by itself: `SHOTS=1 npx playwright test screenshots-stage-05` |
| Speed measurement | `tools/performance/`, on a throwaway database |
| Refresh screenshots | in `e2e/`: `npx playwright test screenshots-stage-03` |

Integration tests create their own `ECommerce_Test_*` database and drop it afterwards. End-to-end tests drop and rebuild `ECommerce_Test_E2E` on each run. Neither touches `ECommerce_Dev`. To use another server, set `ECOMMERCE_TEST_SQLSERVER` to a connection string without a database name.

## Troubleshooting

| Problem | Fix |
|---|---|
| "ConnectionStrings:Default is missing" | Run the `user-secrets` command above. |
| "Auth:SigningKey is missing or too short" | Run the two signing key lines of the setup. |
| End-to-end tests say a port is already used | Stop the API and the dev server you started; the tests need ports 7080 and 4200. |
| The page says the database is unavailable | Check that the SQL Server service runs and that `database update` was applied. |
| The page says the server cannot be reached | Start the API; the dev server forwards `/api` to `https://localhost:7080`. |
| Browser warns about the API certificate | `dotnet dev-certs https --trust` |
| `npm install <package>` fails with `Cannot read properties of null (reading 'edgesOut')` | A bug in npm 11.2. `npm ci` is unaffected. To change dependencies use `npx npm@11.6.2 install ...`. Do not use `--force` or `--legacy-peer-deps`. |
| Git reports "dubious ownership" | The folder is owned by the Administrators group. If you trust it: `git config --global --add safe.directory C:/Dev/e-ecommerc` |

## Layout

```
backend/    ASP.NET Core solution: src/ (Api, Application, Domain, Infrastructure), tests/
frontend/   Angular application
e2e/        Playwright tests
docs/       Requirements, approved design, architecture, reports
```

## Documentation

| Document | Content |
|---|---|
| Closure of [Stage 01](docs/reports/STAGE_01_CLOSURE_REPORT.md) and [Stage 02](docs/reports/STAGE_02_CLOSURE_REPORT.md) | Gates, exceptions, deferred checks (Arabic) |
| Stage 03: [implementation](docs/reports/STAGE_03_IMPLEMENTATION_REPORT.md), [tests and gates](docs/reports/STAGE_03_TEST_REPORT.md), [visual](docs/reports/STAGE_03_VISUAL_REPORT.md), [self-review](docs/reports/STAGE_03_REVIEW_REPORT.md) | Design system and application shells ([plan](docs/implementation/STAGE_03_PLAN.md)) |
| [Security exceptions](docs/security/SECURITY_EXCEPTIONS.md), [performance findings](docs/reports/PERFORMANCE_FINDINGS.md) | What is known and not yet fixed |
| [Third-party notices](THIRD_PARTY_NOTICES.md) | Licences and their obligations |
| [Project audit](docs/reports/audit/FULL_PROJECT_AUDIT_REPORT.md) | The full audit and its defects (Arabic summary; details in the same folder) |
| [Stage 02 report](docs/reports/STAGE_02_REPORT.md) | Authentication: what works, tests, security, screenshots (Arabic) |
| [Stage 01 report](docs/reports/STAGE_01_FOUNDATION_REPORT.md) | The foundation and its quality gates (Arabic) |
| Stage 01 [tests](docs/reports/STAGE_01_TEST_REPORT.md), [security](docs/reports/STAGE_01_SECURITY_REPORT.md), [review](docs/reports/STAGE_01_REVIEW_REPORT.md) | Evidence (Arabic) |
| [Decisions](DECISIONS.md) | Approved decisions |
| [Next tasks](NEXT_TASKS.md) | What happens next |
| [Product scope](docs/product/PRODUCT_SCOPE.md), [requirements](docs/product/FUNCTIONAL_REQUIREMENTS.md), [business rules](docs/product/BUSINESS_RULES.md), [acceptance criteria](docs/product/ACCEPTANCE_CRITERIA.md) | What the product must do |
| [Pages](docs/product/PAGE_INVENTORY.md), [out of scope](docs/product/OUT_OF_SCOPE.md) | Boundaries |
| [Architecture index](docs/architecture/README.md) | System, backend, frontend, database, API, security, testing |
| [API contract](docs/api/openapi.yaml), [database schema](docs/database/schema.sql) | Design-time references |
| [Implementation roadmap](docs/implementation/IMPLEMENTATION_ROADMAP.md) | Nine implementation stages |
| [Final design system](docs/design/final/DESIGN_SYSTEM.md), [components](docs/design/final/COMPONENT_CATALOG.md), [page designs](docs/design/final/PAGE_DESIGN_SPECIFICATIONS.md) | Approved design |
| [Phase 03 closure](docs/reports/PHASE_03_CLOSURE_REPORT.md) | Architecture approval and the Bootstrap amendment (Arabic) |
| Earlier reports | [docs/reports/](docs/reports/) |
| [Agent handoff](docs/handoff/MAIN_AGENT_HANDOFF.md) | Context for continuing the work |

Fonts are self-hosted under the SIL Open Font License ([licences](frontend/public/fonts-licenses/)). Other third-party components: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
