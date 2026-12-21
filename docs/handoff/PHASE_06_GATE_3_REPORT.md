# Phase 06, Gate 3: GitHub Actions and continuous integration (2026-12-21)

Status: **Gate 3 complete locally. The workflows have NOT run on GitHub** (there is no remote), so no workflow is claimed to pass. Nothing was pushed, published, merged or deployed. No remote was created.
Checkpoint before this gate: `74f7ef7`. No application business logic was changed.

Design, triggers, security table and verification matrix: [docs/testing/CI_PIPELINE.md](../testing/CI_PIPELINE.md).

## 1. What was added

| Item | Purpose |
|---|---|
| `.github/workflows/ci.yml` | `backend` and `frontend` jobs on push to `main` and on pull requests |
| `.github/workflows/security.yml` | Gitleaks over the full history (push, pull request, weekly) |
| `.github/workflows/e2e.yml` | Full Playwright Chromium suite (weekly, release tags, manual) |
| `.github/workflows/browsers.yml` | Optional manual Firefox or WebKit smoke (informational) |
| `.github/dependabot.yml` | npm (frontend, e2e), NuGet and GitHub Actions, grouped weekly |
| `.github/actions/sqlserver/action.yml` | Throw-away SQL Server 2022 container, random `sa` password, readiness wait |
| `.github/scripts/check-overrides.mjs` | Fails if the five approved npm overrides change or stop resolving |
| `.github/scripts/sqlcmd-docker.sh` | Runs `sqlcmd` inside the container |
| `e2e/database.ts`, `e2e/start-api.mjs` | Optional SQL authentication (`E2E_SQL_*`, `E2E_SQLCMD`); default behaviour unchanged |
| `docs/testing/CI_PIPELINE.md` | Documentation of all of the above |

## 2. Local verification results

| Check | Result |
|---|---|
| Workflow syntax | actionlint 1.7.12 (checksum verified): **no findings** on all four workflows; all `.github` YAML parses |
| `dotnet restore --locked-mode`, Release build | **0 warnings, 0 errors** |
| Backend unit tests (Release, TRX report) | **45 of 45 passed** |
| Backend integration tests (Release, TRX report, local SQL Server, own `ECommerce_Test_*` databases) | **457 of 457 passed** (3 min) |
| `dotnet ef migrations has-pending-model-changes` | **No pending model changes** |
| Frontend `npm ci`, `npm ls --all`, `check-overrides.mjs`, `npm ls semver tar css-what minimatch glob` | **All succeeded**; the override check reports `semver@7.8.6, tar@8.1.10, css-what@8.1.0, minimatch@11.0.19, glob@15.0.9` |
| `npm audit --audit-level=high` | **0 vulnerabilities** |
| Angular lint, unit tests, production build | **Lint clean; 249 of 249 tests passed; build succeeded** |
| E2E infrastructure after the SQL-authentication change | **Auth suite, 21 of 21 passed** (local Windows-authentication path) |
| Clean isolated setup (fresh `git clone` of `74f7ef7`) | `dotnet tool restore`, `dotnet restore --locked-mode`, `npm ci` (frontend and e2e), frontend build, `ef database update` on a new empty database, `seed-reference`, `seed-demo`, `seed-admin`, and starting the API on a spare port with `/health/ready` and `/api/v1/health` answering 200: **all worked**. The throw-away database was dropped and the API process stopped by its process id |
| Mermaid diagrams | **All 28 blocks in 6 documents render** with mermaid-cli 11 (official renderer) in headless Chromium; the new diagrams were also looked at |
| Arabic catalog screenshot | **Fixed**: the picture script now creates the catalog once per run (6 unique products); all 16 pictures regenerated |
| Gitleaks (Gate 1 scan; staged files scanned again before the commit) | No leaks |

The full end-to-end suite was **not** re-run in this gate (about 25-40 minutes, unchanged application). Performance testing was not repeated.

## 3. What can only be verified by running on GitHub

- That the SQL Server container starts, that `sqlcmd` through `docker exec` and SQL authentication work with the e2e tooling, and that the integration tests pass **on Linux** (they ran on Windows here; Linux-only failures in paths, case sensitivity or the native SkiaSharp library are possible).
- That Playwright Chromium runs on the runner with the development certificate.
- That the four pinned action SHAs resolve and the workflow expressions behave (syntax is checked; behaviour is not).
- That Dependabot accepts its configuration and that NuGet update pull requests behave with `--locked-mode`.
- Run time. The estimates (integration tests about 3 minutes locally) are not GitHub timings.

Expect one or two small fixes after the first real run, most likely in the Linux-only parts. **None of this means a workflow is green.**

## 4. Security configuration (summary)

Read-only `contents` permission everywhere; `pull_request` only (no `pull_request_target`); no secrets used; `persist-credentials: false`; only four official actions, pinned by commit SHA; Gitleaks CLI verified by pinned SHA-256; random per-job database password, masked; CI has no `ECommerce_Dev` or real database; short artifact retention and failed-test diagnostics only; Dependabot grouped by ecosystem. The approved override policy is enforced, not widened.

## 5. Remaining limitations

1. First GitHub run pending (section 3).
2. A CI status badge was **not** added to the README (the repository URL does not exist yet). The existing badges are unchanged. Add a CI badge in Gate 4 after the first green run.
3. The full Chromium suite is not on every push (weekly, tags and manual). Firefox and WebKit are manual and informational; WebKit stays environment-limited.
4. `npm audit` depends on the live advisory database, so a new advisory can turn CI red without a code change. That is intended under the override policy.
5. The README's `dotnet user-secrets set ...` commands were **not executed**: they would change the maintainer's real user-secrets store (the same project id holds the connection to the development database). Everything they configure was verified through the equivalent environment variables. The rest of the README commands were run in the clean clone.
6. The `mcr.microsoft.com/mssql/server:2022-latest` image is referenced by tag, not by digest (a digest could not be verified from here).
7. The GitHub repository settings (secret scanning, push protection, private vulnerability reporting, branch protection, fork-workflow approval) cannot be committed; they are part of Gate 4.
8. Unchanged from earlier gates: no Linux, real-device, screen-reader or native-speaker verification; production readiness is **not** claimed.

## 6. Gate 4: exact publication steps (nothing below has been run)

Gate 4 starts only with the owner's explicit approval to publish.

1. **Re-check the local state:** `git status` clean, `git log --oneline -1` is the commit to publish, no remote (`git remote -v` empty). Optionally run `gitleaks git .` once more.
2. **Create the repository on GitHub** (owner's account): a new, **empty** repository (no README, licence or `.gitignore`, because the project has its own), visibility as the owner chooses (public for the portfolio). Name for example `e-ecommerc`. Copy its URL.
3. **Add the remote:** `git remote add origin <URL>`.
4. **Publish only `main`:** `git push -u origin main`. Do **not** use `--all`, `--mirror` or `--force`, and do not push `perf/performance-audit` or `exp/ssr-prerender` (DEC-111). Check with `git ls-remote --heads origin` that only `main` exists.
5. **Watch the first runs** in the Actions tab: `CI`, `Security` (both start on the push). Fix any Linux-specific problem in small commits. Then start `End-to-end (Chromium)` manually (Run workflow) and read its result. Record the real outcomes; do not report green before they are green.
6. **Apply repository settings** (Settings): enable Dependabot alerts and security updates, secret scanning and push protection, private vulnerability reporting (needed by SECURITY.md); in Actions, set workflow permissions to read-only and require approval for workflow runs from outside collaborators; add branch protection on `main` requiring the `CI` and `Security` checks (after they have run once).
7. **Add the CI badge** to the README using the real repository URL and commit it.
8. **Check the public page:** README renders, images and Mermaid diagrams appear, links work, the Security tab shows no alerts, and the repository description and topics are set.
9. **Record** the URL and the published commit in `PROJECT_STATUS.md`, `DECISIONS.md` and the handoff, in one commit, and push it.
10. **Stop.** The Live Demo (Gate 5) needs its own approval.
