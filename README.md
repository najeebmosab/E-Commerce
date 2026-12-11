# e-ecommerc

A compact full-stack e-commerce application: a customer storefront and an admin dashboard for a single store with one warehouse, backed by a shared REST API and database.

> **Status: Stage 01 (project foundation) implemented and verified, awaiting owner approval.** The application runs, but has no shop features yet: no sign-in, catalog, cart or orders. See [PROJECT_STATUS.md](PROJECT_STATUS.md).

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
| http://localhost:4200 | Storefront: the temporary foundation check screen |
| http://localhost:4200/admin | Administration placeholder (no features until sign-in exists) |
| https://localhost:7080/api/v1/health | API and database status |
| https://localhost:7080/health/live, `/health/ready` | Liveness and readiness probes |
| https://localhost:7080/openapi/v1.json | Description of the **implemented** API (development only) |

The planned API is [docs/api/openapi.yaml](docs/api/openapi.yaml); only `GET /api/v1/health` exists today.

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
| End-to-end tests | in `e2e/`: `npx playwright test` (starts both servers if they are not running) |
| Refresh screenshots | in `e2e/`: `npm run screenshots` |

Integration tests create their own `ECommerce_Test_*` database and drop it afterwards; they never touch `ECommerce_Dev`. To use another server, set `ECOMMERCE_TEST_SQLSERVER` to a connection string without a database name.

## Troubleshooting

| Problem | Fix |
|---|---|
| "ConnectionStrings:Default is missing" | Run the `user-secrets` command above. |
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
| [Stage 01 report](docs/reports/STAGE_01_FOUNDATION_REPORT.md) | What was built and the quality gates (Arabic) |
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

Fonts are self-hosted under the SIL Open Font License ([licences](frontend/public/fonts-licenses/)).
