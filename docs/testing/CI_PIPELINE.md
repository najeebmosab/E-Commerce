# Continuous Integration

Phase 06, Gate 3. **Status: written and validated locally; not yet executed on GitHub.** Nothing in this page claims that a workflow has passed on GitHub: the repository has no remote yet. What was verified on the maintainer's machine, and what can only be verified by a real run, is listed in [Verification status](#verification-status).

Everything runs on free GitHub-hosted Ubuntu runners. There are no paid services, no self-hosted runners, no secrets and no third-party services beyond GitHub itself and the official Microsoft SQL Server container image.

## Workflows

| File | Trigger | Jobs | Purpose |
|---|---|---|---|
| [`ci.yml`](../../.github/workflows/ci.yml) | push to `main`, pull request to `main`, manual | `backend`, `frontend` | Build and test everything that is fast enough to run on every change |
| [`security.yml`](../../.github/workflows/security.yml) | push to `main`, pull request, weekly (Monday 04:17 UTC), manual | `gitleaks` | Secret scan over the whole Git history |
| [`e2e.yml`](../../.github/workflows/e2e.yml) | weekly (Sunday 03:43 UTC), tags `v*`, manual | `chromium` | The full Playwright Chromium suite (about 25-40 minutes), not run on every push |
| [`browsers.yml`](../../.github/workflows/browsers.yml) | manual only | `smoke` | Optional Firefox or WebKit smoke subset. **Informational**; WebKit is documented as environment-limited ([KNOWN_ISSUES.md](../../KNOWN_ISSUES.md)) |
| [`dependabot.yml`](../../.github/dependabot.yml) | weekly | n/a | Version and security update pull requests for npm (frontend and e2e), NuGet and GitHub Actions |

Supporting files: [`.github/actions/sqlserver`](../../.github/actions/sqlserver/action.yml) (a throw-away SQL Server container), [`.github/scripts/check-overrides.mjs`](../../.github/scripts/check-overrides.mjs) (the dependency-override policy check), [`.github/scripts/sqlcmd-docker.sh`](../../.github/scripts/sqlcmd-docker.sh) (runs `sqlcmd` inside the container).

### `backend` job (ci.yml)

1. .NET SDK from `backend/global.json` (10.0.300, roll-forward to the latest feature band).
2. `dotnet restore --locked-mode` (fails if a `packages.lock.json` is out of date) and `dotnet tool restore` (EF tools 10.0.16).
3. `dotnet build -c Release`.
4. Unit tests (45) with a TRX report.
5. A SQL Server 2022 container with a random `sa` password that exists only in this job (masked in the log, never stored).
6. Integration tests (457): each run creates its own `ECommerce_Test_*` database from the real migrations and drops it afterwards, on that empty container, with synthetic data.
7. Migration verification: `dotnet ef migrations has-pending-model-changes` (the model and the migrations agree), `database update` on an empty database, and an idempotent migration script saved as an artifact.
8. Test results (TRX) and the migration script are uploaded as an artifact (14 days).

### `frontend` job (ci.yml)

1. Node.js 24 (the project allows 22.12+ or 24), npm cache keyed on the lock file.
2. `npm ci` and a check that the install left `package-lock.json` unchanged.
3. `npm ls --all` (no invalid, missing or extraneous entries).
4. **Override policy** ([DEPENDENCY_OVERRIDES.md](../security/DEPENDENCY_OVERRIDES.md), DEC-109 D1): `check-overrides.mjs` fails if the five overrides (`semver`, `tar`, `css-what`, `minimatch`, `glob`) differ from the approved versions, if an unapproved override appears, or if any copy in the installed tree resolves to a different version; then `npm ls semver tar css-what minimatch glob`.
5. `npm audit --audit-level=high` (zero findings expected with the overrides in place).
6. `ng lint`, unit tests (249), and the production build; the build output is uploaded for 7 days.

Changing an override on purpose means editing `APPROVED` in `check-overrides.mjs` in the same pull request, so the change is visible to a reviewer. The approved policy is preserved, not widened.

### `chromium` job (e2e.yml)

The real API (Release build) runs against a fresh `ECommerce_Test_E2E` database on the throw-away container, with the Angular dev server, driven by Playwright Chromium. Playwright waits for the API (`/health/ready`) and the dev server before the first test. The suite runs **without retries**, and the workflow skips nothing: the 15 opt-in tests (for example the screenshot generators, guarded by `SHOTS`) are skipped by the tests themselves, as locally. A 90-minute job limit applies; one worker is used. On failure only `e2e/test-results` (traces and screenshots of failed tests, throw-away data) is uploaded, for 7 days. Mailbox files are never uploaded.

To let the same suite run without Windows authentication, `e2e/database.ts` and `e2e/start-api.mjs` accept `E2E_SQL_SERVER`, `E2E_SQL_USER`, `E2E_SQL_PASSWORD` and `E2E_SQLCMD`. Without them nothing changes (local Windows authentication). The database name is still fixed in code and checked before any drop.

## Security configuration

| Concern | What is configured |
|---|---|
| Token permissions | `permissions: contents: read` on every workflow; no job asks for more |
| Untrusted pull requests | `pull_request` is used, never `pull_request_target`, so code from a fork runs with a read-only token and no secrets. No workflow uses a secret at all |
| Checkout | `persist-credentials: false`, so the token is not left in the working copy |
| Third-party actions | Only four official GitHub actions (`checkout`, `setup-dotnet`, `setup-node`, `upload-artifact`), each **pinned to a full commit SHA** with the version in a comment. Dependabot proposes updates |
| Secret scanning | Gitleaks 8.30.1 over the full history (`fetch-depth: 0`) on push, pull request and weekly. The CLI is downloaded from the official release and verified against a pinned SHA-256 before it runs; matches are redacted in the log. No action and no licence key |
| Test credentials | The `sa` password is random per job and masked; signing keys for the migration step are generated inside the step; the E2E administrator password is generated by the Playwright config per run. Nothing is reused or stored |
| Database safety | CI has no connection string for `ECommerce_Dev` or any real database; the test code refuses databases whose name does not start with `ECommerce_Test_` |
| Artifacts | Short retention (7-14 days). Only TRX results, a migration script, the build output and failed-test diagnostics from throw-away data |
| Concurrency | `ci.yml` and `security.yml` cancel superseded runs on the same ref |
| Dependency updates | Dependabot, grouped by ecosystem; npm updates must pass the override and audit checks; NuGet updates must also update the lock files (the locked restore fails otherwise) |

Repository settings to apply **after** publication (Gate 4; they cannot be committed): enable secret scanning and push protection, private vulnerability reporting, Dependabot alerts and security updates, branch protection on `main` requiring the `CI` and `Security` checks, and "Require approval for all outside collaborators" for workflow runs from forks.

## Verification status

| Check | Status |
|---|---|
| Workflow YAML syntax and expressions | **Verified locally** with actionlint 1.7.12 (no findings); all `.github` YAML parses |
| Dependabot file | YAML parses; schema accepted only when GitHub reads it |
| Release build, locked restore, unit tests with TRX output | **Verified locally** (Windows) |
| Integration tests in Release with TRX output | **Verified locally** against local SQL Server with Windows authentication (result in the Gate 3 report) |
| `ef migrations has-pending-model-changes` | **Verified locally** (no pending changes) |
| Frontend `npm ci`, `npm ls`, override check, `npm audit`, lint, unit tests, build | **Verified locally** (result in the Gate 3 report) |
| E2E infrastructure still works after adding SQL authentication options | **Verified locally** (Windows authentication path: the auth suite, 21 tests, passed) |
| Gitleaks over the history | **Verified locally** (Gate 1: no leaks) |
| SQL Server container, `sqlcmd` through `docker exec`, SQL authentication path | **Requires a GitHub run** (Docker is not available on the maintainer's machine) |
| Backend tests on **Linux** | **Requires a GitHub run.** Locally they ran on Windows only; a Linux-specific failure (path or case sensitivity, the native SkiaSharp library) is possible |
| Playwright Chromium on Linux with a development certificate | **Requires a GitHub run** |
| Pinned action SHAs resolve and run | SHAs were read from the official repositories' tags; **requires a GitHub run** |
| Whether every workflow is green | **Unknown until it runs on GitHub.** Expect to need one or two small fixes after the first run, mainly in the Linux-only parts |

## Running the same checks locally

```powershell
dotnet restore backend/ECommerce.sln --locked-mode
dotnet build backend/ECommerce.sln -c Release --no-restore
dotnet test --project backend/tests/ECommerce.UnitTests -c Release --no-build
dotnet test --project backend/tests/ECommerce.IntegrationTests -c Release --no-build
npm ci --prefix frontend
node .github/scripts/check-overrides.mjs
npm --prefix frontend audit --audit-level=high
npm --prefix frontend run lint ; npm --prefix frontend test ; npm --prefix frontend run build
```

Or `./test.ps1`, which also runs the end-to-end suite.
