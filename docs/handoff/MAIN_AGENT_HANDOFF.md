# Main Agent Handoff

Last updated: 2026-12-21

## State

**Phase 06 Gate 4 complete (2026-12-21, DEC-113):** public repository https://github.com/najeebmosab/E-Commerce, only `main` published, CI and Security green on GitHub, Chromium E2E 363/363 (twice), branch protection and security settings on, Dependabot PRs open. Gate 5 (live demo) not started: wait for the owner. Do not add `Claude-Session` links to commits (DEC-111). Details: [PHASE_06_GATE_4_REPORT.md](PHASE_06_GATE_4_REPORT.md). From now on `main` is protected: changes go through a pull request with the three required checks.

Phases 01 to 03 are **closed**. Phase 04: **Stages 01 to 06 are closed** (DEC-054 to DEC-076). Stage 05 was closed at `8045459` ([closure](../reports/STAGE_05_CLOSURE_REPORT.md)). Stage 06 was closed at `a0d0216` ([closure](../reports/STAGE_06_CLOSURE_REPORT.md)). `ECommerce_Dev` holds 150 products, 32 categories, 15 brands, 480 variants, 579 pictures (corrected 2026-12-14), one administrator and one customer (created by the owner in manual review) with a cart of 4 lines. Keep that data. One migration, `InitialSchema`. Open and recorded: [SE-001](../security/SECURITY_EXCEPTIONS.md) (`tar`, mitigated by overrides; see the end of this file for the current state), [performance findings](../reports/PERFORMANCE_FINDINGS.md) (LCP not met), [deferred verification](../testing/QUALITY_GATES.md#deferred-verification).

The owner reviewed the running application by hand and created a customer account (DEC-077). All project servers were stopped at the end of 2026-12-14.

**Final tested revision of Stage 06:** `a0d0216` (814 passed). Stage 07 test results are in its [test report](../reports/STAGE_07_TEST_REPORT.md).

**Stage 07 (checkout, orders, coupons and payments) is CLOSED (DEC-084, [closure](../reports/STAGE_07_CLOSURE_REPORT.md)) after an independent code review.** See [implementation](../reports/STAGE_07_IMPLEMENTATION_REPORT.md), [tests](../reports/STAGE_07_TEST_REPORT.md), [security](../reports/STAGE_07_SECURITY_REVIEW_REPORT.md), [defects](../reports/STAGE_07_DEFECTS.md). Final run: 399 backend, 227 frontend, 403 browser tests, 7 production-build checks. **Next:** prepare the Stage 08 plan for owner approval. Do not start Stage 08, push, publish or deploy without the owner's say-so. The gateway secret lives only in the Api project's user secrets (never print or commit it); `ECommerce_Dev` is unchanged and has no Stage 07 migration.

**Stage 08 (administration: dashboard, customers, settings, activity log) is CLOSED (DEC-085 to DEC-090, [closure](../reports/STAGE_08_CLOSURE_REPORT.md)) after an independent code review; PF-005 accepted.** Local revisions `bc9fc8c`, `f659e7d`, `85d3666`, then the last Stage 08 commit on `main` (see `git log`); nothing pushed or deployed; no migration; `ECommerce_Dev` untouched. See [implementation](../reports/STAGE_08_IMPLEMENTATION_REPORT.md), [tests](../reports/STAGE_08_TEST_REPORT.md), [security](../reports/STAGE_08_SECURITY_REVIEW_REPORT.md), [defects](../reports/STAGE_08_DEFECTS.md). **Next:** prepare the Stage 09 plan for owner approval; do not implement Stage 09, push or deploy without it.

**Stage 09 (integration, hardening, cleanup, documentation, portfolio readiness) is CLOSED (2026-12-19, DEC-103, [closure](../reports/STAGE_09_CLOSURE_REPORT.md)); the implementation roadmap (Stages 01 to 09) is complete.** The accepted limitations below stand exactly as documented. Application code is frozen at `e4de718` (R2: the earlier R `a5e2883` plus one stylesheet rule for a WebKit-only checkout overflow, D9-04); later commits are tests, tools and documents. Closure-round results: PF-002 investigated and accepted as a limitation, Chromium 400 passed on R, Firefox flake T9-01 bounded (requests never reach the API), WebKit classified as an environment limitation, Git history not rewritten (GitHub no-reply address allowed for future commits), GitHub settings defaults recorded (secret scanning, Dependabot alerts and security updates ON after the first push). Read [implementation](../reports/STAGE_09_IMPLEMENTATION_REPORT.md), [tests](../reports/STAGE_09_TEST_REPORT.md), [security](../reports/STAGE_09_SECURITY_REVIEW_REPORT.md), [performance](../reports/STAGE_09_PERFORMANCE_REPORT.md), [defects](../reports/STAGE_09_DEFECTS.md), [readiness](../reports/STAGE_09_PORTFOLIO_READINESS.md). Four separate verdicts: implementation complete with documented unmet targets; portfolio ready; public GitHub ready; **public deployment not ready**. Nothing pushed or deployed; no migration; `ECommerce_Dev` untouched; history not rewritten. Owner decisions of 2026-12-19: PF-003 accepted as a documented limitation (target kept), SE-001 accepted for portfolio closure (no Angular 22), MIT licence, `.mcp.json` untracked. **Next step:** the owner's final GitHub repository review before the first push (name, description, settings). Do not push, deploy or rewrite history unasked; public deployment is not ready.

**Open, non-blocking, not to be worked on unasked:**

- PF-005: dashboard summary p95 666 ms (Debug) / 600 ms (Release) with ten requests at once, 120 ms one at a time; target 500 ms. Needs an owner decision ([test report](../reports/STAGE_08_TEST_REPORT.md#performance)).

- [SE-001](../security/SECURITY_EXCEPTIONS.md): `tar` in development tooling, **mitigated by compatible overrides, compatibility risk accepted (D1, DEC-109), not an upstream fix**.
- [PF-001 to PF-003](../reports/PERFORMANCE_FINDINGS.md): sign-in p95, blocking time, largest paint.
- [Deferred](../testing/QUALITY_GATES.md#deferred-verification): real devices, screen reader, browsers other than Chromium, native review of Arabic and Hebrew.
- One merge key is remembered per cart ([limit](../reports/STAGE_06_IMPLEMENTATION_REPORT.md#limits-to-know)).
- Administrator product options with `[null]`: from reading the code, unverified ([observation](../reports/STAGE_06_SECURITY_REVIEW_REPORT.md#observations-not-changed)).

Keep `backend/src/ECommerce.Api/App_Data/demo-repair/` (its journal undoes the picture corrections) and the earlier picture files in `App_Data/media/`: 107 of them are no longer referred to and are kept for that rollback.

To run the application: in `backend/`, `dotnet run --project src/ECommerce.Api --launch-profile https`; in `frontend/`, `npm start`; then http://localhost:4200.

## Performance Audit State (2026-12-20)

Read [docs/performance/PERFORMANCE_AUDIT.md](../performance/PERFORMANCE_AUDIT.md) first. Two code changes are committed locally and outside the closed-stage record: the list-aggregate rewrite in `StorefrontService` and the public catalog output cache (`Middleware/CatalogCache.cs`, DEC-104). The list query budget is 6 commands. Perf databases `ECommerce_Test_PerfAudit` and `ECommerce_Test_PerfVolume` are throwaway and may be dropped. A resumed audit starts from section 6 of the report.

## Rules From the Owner

- Work only inside `C:\Dev\e-ecommerc`; verify the directory before changing anything.
- Do not touch BankManager or any unrelated project or database, or global tool and system settings.
- Do not access, modify or copy the legacy e-commerce repository, including its credentials, configuration, code, or assets.
- PrimeNG and its companion packages are prohibited (DEC-040). No Angular Material, CDK, Tailwind, NgRx or other UI framework without a demonstrated need and approval. No Bootstrap JavaScript bundle, no jQuery.
- Deferred features ([OUT_OF_SCOPE.md](../product/OUT_OF_SCOPE.md)) need owner approval before becoming requirements.
- Optimize for engineering quality and proportionate design, not feature count.
- Final summaries to the owner are in Arabic.
- No additional skills, tools or dependencies without the owner's approval; no personal browser profiles or authenticated sessions; never fabricate screenshots, test results or runtime verification.
- Preserve the approved design prototype and all historical concepts.
- Use small sequential workloads; the machine has 8 GB of memory. Stop only processes you started.
- Run long test suites in foreground batches and record each result: a background run was stopped when memory ran out ([checkpoint](../reports/STAGE_03_FINAL_VERIFICATION_CHECKPOINT.md)).
- Stopping the `npm start` task can leave its `ng serve` child on port 4200; check the port.
- Never drop or overwrite an existing database; destructive tests only on `ECommerce_Test_*`.
- Local commits only; no remote.
- Ask first for: destructive operations, system-wide installs or upgrades, changes to approved architecture or business policy, paid dependencies, deployment, publishing, credentials.

Confirm with the owner what each later stage permits.

## Reading Order

1. [PROJECT_STATUS.md](../../PROJECT_STATUS.md), [NEXT_TASKS.md](../../NEXT_TASKS.md), [DECISIONS.md](../../DECISIONS.md)
2. [README.md](../../README.md) (setup, run, test), the [Stage 03 report](../reports/STAGE_03_IMPLEMENTATION_REPORT.md) and the defect registers ([audit](../reports/audit/DEFECT_REGISTER.md), [Stage 03](../reports/stage-03/DEFECT_REGISTER.md))
3. [Roadmap](../implementation/IMPLEMENTATION_ROADMAP.md) and the [architecture index](../architecture/README.md)
4. [Business rules](../product/BUSINESS_RULES.md), [acceptance criteria](../product/ACCEPTANCE_CRITERIA.md), [page inventory](../product/PAGE_INVENTORY.md)
5. Design: [design system](../design/final/DESIGN_SYSTEM.md), [page specifications](../design/final/PAGE_DESIGN_SPECIFICATIONS.md)

## Core Consistency Model

Stock is deducted atomically at order placement → unpaid electronic orders expire after 30 minutes and restore it → cancellation before shipment restores it once → delivery failure restores nothing → a late payment never reopens an order and is flagged for refund → a duplicate success never changes a Paid order. Orders keep immutable snapshots. Details: [transaction strategy](../database/TRANSACTION_STRATEGY.md).

## Things That Will Bite

- Git says "dubious ownership" (the folder belongs to Administrators). Do not change global Git config; set `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0=C:/Dev/e-ecommerc` for the command.
- npm 11.2.0 cannot `npm install` here; use `npx npm@11.6.2 install`. `npm ci` is fine. The global Angular CLI is 19; use the project's.
- `dotnet test` needs `--solution` or `--project` (Microsoft.Testing.Platform).
- EF retry on failure is on: wrap manual transactions in `Database.CreateExecutionStrategy()`.
- Register `PostConfigure`, not `Configure`, to override options that `AddControllers()` also sets.
- Every endpoint requires sign-in unless marked `[AllowAnonymous]`, and a new one must be added to the matrix in `AuthorizationTests`. Administration controllers derive from `AdminControllerBase`.
- Customer data is filtered by `ICurrentUser.UserId` inside the query; a foreign record is a 404.
- Tests override secrets with `PostConfigure` in `ApiFactory`, because user secrets outrank `UseSetting` in Development.
- Time comes from `TimeProvider`; the tests move it. Identity's lockout and reset-token expiry use the real clock.
- Do not put a `type` attribute on a component host: Bootstrap's right-to-left CSS styles `[type=email]` and flips everything inside.
- Bootstrap's right-to-left build has no `.text-break`.
- `Microsoft.Identity.Client.NativeInterop` may not be redistributed; `ECommerce.Api.csproj` keeps it out of the output. Do not remove that line. Microsoft Entra interactive sign-in to SQL Server would not work without it.
- Update `THIRD_PARTY_NOTICES.md` when dependencies change.
- The header has about 2px to spare at 320px; `e2e/tests/reflow.spec.ts` fails if it wraps.
- `screenshots.spec.ts` writes PNGs into `docs/reports/screenshots/stage-02/`; do not commit them by accident. Run Stage 03's alone: `npx playwright test screenshots-stage-03`.
- `screenshots-final-review.spec.ts` and `screenshots-stage-03.spec.ts` also overwrite earlier evidence; restore those folders after a run. `screenshots-stage-04` runs only with `SHOTS=1` and by itself.
- A new catalog write that picks a slug or checks a shared name must take the catalog lock (`lockCatalog: true`).
- A list request has at most 6 SQL commands (`QueryCountTests`; raised from 5 by the performance audit, DEC-104).
- Stock changes only by a relative, conditional update with its movement in the same transaction; never "set to".
- A running API locks the Debug build; build and test with `-c Release` meanwhile, and ask before stopping a process you did not start.
- A component name containing "gallery" fails the production check.
- `dotnet publish -r <rid>` rewrites the lock files; restore them.
- The API must be started from `backend/` with `dotnet run --project`, or from its project folder; elsewhere it finds neither its settings nor the pictures.
- A navigation link is added in `frontend/src/app/layouts/navigation.ts` only when its page exists (DEC-060).
- The gallery (`src/app/dev/`, `dev-assets/`) must stay out of production: `e2e/production/` checks it.
- Add every new component to the gallery, and its texts to all three languages.
- ngx-translate keeps a failed request: load languages only through `LanguageService`, which forgets failures (VR-001).
- A dialog gets its message area from `app-sheet-frame`; any other overlay (a side panel) must include `<app-dialog-toasts />`.
- In browser tests, wait for the new page before filling a field that the previous page also has.
- Avoid class names Bootstrap already styles (`mark`, `row`, `small`) inside components.
- In Git Bash, an argument starting with `/` is rewritten to a Windows path (`MSYS_NO_PATHCONV=1`).
- A visitor without a session produces one expected 401 from `/auth/refresh` at start-up.
- End-to-end tests rebuild `ECommerce_Test_E2E` and need ports 7080 and 4200 free. Beside a running development server set `E2E_API_PORT`, `E2E_WEB_PORT` and `E2E_CONFIGURATION=Release`.
- `screenshots-stage-06` runs only with `SHOTS=1` and by itself (it needs an empty catalog).
- A cart change on the server locks the customer row first (`LockUserAsync`); order placement must keep that order.
- `FK_Categories_Parent` is raw SQL in the migration; EF does not know about it.
- `frontend/public/vendor/` is generated by `npm run styles` (runs before start, build and test).
- `body` has `overflow-x: clip`, so check horizontal overflow by element rectangles (see `e2e/tests/support.ts`).
- Several documents are generated; edit the source ([table](../architecture/README.md#generated-files-and-checks)). After a schema change run `docs/database/tools/check-parity.py`.
- UI/UX Pro Max is in `.claude/skills/ui-ux-pro-max/` (DEC-025); run its `search.py` without Python's `-I` flag.

## Design Prototype Map (`docs/design/final/`, approved, do not modify)

`index.html` preview hub · `components.html` · `pages/` · `assets/` · `screenshots/` · `tools/` (`serve.mjs` on port 4318 and QA scripts run through Playwright MCP). It is a static prototype: treat its JavaScript as a description of behaviour, not as a base to build on.

Historical concepts are in `docs/design/concepts/` (preview on port 4317). Do not modify them.

## Conventions

- IDs: `FR-*`/`NFR-*` requirements, `BR-*` rules, `PG-*` pages, `AC-*` criteria, `DEC-*` decisions, `ARCH-*` architecture decisions, `PTD-*` proposed technical decisions, `DESIGN-*`, `OQ-*` (all resolved), `OOS-*` deferred, `WF-*` workflows, `T-*`, `SEC-*`, `E2E-*` tests. Never reuse an ID.
- Requirements are approved. Rule details not marked with a decision are proposed; do not present them as approved.
- When a proposal is approved: add a `DEC-*` entry, then update the affected documents.
- UI text is never hard-coded: add keys to all three files under `frontend/public/i18n/<feature>/`.
- Colours come from the design tokens, never raw values in components.

## Performance Audit Round 3 (2026-12-20)

ROUND 5 CHECKPOINT (2026-12-21, owner-requested shutdown; report section 16, resume plan in NEXT_TASKS.md "Round 5 resume"): customer isolation tests, review fixes (DROP_EXISTING migration, outbox per-send timeout, guard), OrderListIndexes applied to ECommerce_Dev (backup taken), npm overrides (audit 0), prerender experiment on branch exp/ssr-prerender, default-rate-limit, multi-instance, stress/spike/overload runs. The 120-minute soak was INTERRUPTED at about 22 min and must restart. Earlier: checkpoint `dec9cbe` (local, nothing pushed; be6b43f was the end of round 2). Round 3 added: resource guards, outbox claim (R3-01), 499 handling (R3-02), CLS fix (R3-03), order-list two-step paging (R3-05), multi-instance and soak evidence (report section 14). Round 4 (report section 15) added: identity proof in guard.mjs, migration OrderListIndexes (not applied to Dev), outbox lease hardening (at-least-once), 60-min soak and 5-min open loops on the final build, 171k-order database, full Chromium suite. Open items are listed in section 15.11 and NEXT_TASKS.md. Round 2 added: dashboard 30 s cache (DEC-105), versioned catalog cache key, trusted forwarded headers, auth/open-loop/dashboard/cache-race tools, token-refreshing mixed workload, consistent 20k-order volume dataset (33/33). Round 3 mandate: resource guards, independent review, payment concurrency, Angular PF-002/PF-003, long soaks, longer open-loop, 100k volume, multi-instance, security, final regression and report. Progress is recorded in the last section of `docs/performance/PERFORMANCE_AUDIT.md`. Perf databases are throwaway; scripts live in `tools/performance/`. Never push or deploy.

## Performance Audit Round 6 (2026-12-21)

Final tested application revision `57b09ed` (later commits are documentation, raw evidence and charts only). Report: `docs/performance/PERFORMANCE_AUDIT.md` section 17 (verdicts 17.10, limits 17.11, owner decisions 17.13). Git in this environment needs `git -c safe.directory=C:/Dev/e-ecommerc ...` (dubious-ownership check; the global config was not changed). New tools: `tools/performance/frontend-auth.mjs` (authenticated Lighthouse, memory, interaction), `make-perf-admin.mjs` (administrator with a known password on a marked throwaway database), `soak-db-monitor.mjs`, `startapi-perf.sh`, `run-soak120.sh`, `make-charts-r6.mjs`. New config key `Email:OutboxLeaseSeconds`. Experiment branch `exp/ssr-prerender` is unmerged. Databases: `ECommerce_Test_PerfAudit` now holds about 242k orders (marked throwaway); `ECommerce_Dev` untouched since Round 5. Use Windows-style paths for tool arguments from Git Bash (`MSYS_NO_PATHCONV=1`).

## Audit Closure and Phase 06 preparation (2026-12-21, DEC-109)

The engineering performance audit is **closed** (audit section 18). Application code is unchanged since `57b09ed`; the only tool change is that `tools/performance/mixed.mjs` records the 409 `code`. Owner decisions D1-D6 are approved and recorded in DEC-109. Resolved: the 224,185 409s are expected stock and cart-state conflicts; pool use 59-61 of 100 (3 min); handle growth bounded and released short term, long-run leak **not ruled out**. Accepted limitations, **not passes**: mobile LCP/TBT, admin order list under saturated load. Not claimed: production readiness. Git in this environment still needs `git -c safe.directory=C:/Dev/e-ecommerc`. No remote exists. **Next:** [PHASE_06_EXECUTION_PLAN.md](PHASE_06_EXECUTION_PLAN.md); wait for the owner's explicit approval of each gate; never push, merge or deploy without it; never force-push `main`.

## Phase 06 Gates 1-3 (2026-12-21, DEC-110 to DEC-112)

Gate 1 (repository safety, no leaks), Gate 2 (portfolio README, 16 synthetic-data screenshots, verified diagrams in `docs/architecture/DIAGRAMS.md`, SECURITY.md, CONTRIBUTING.md, `docs/README.md`) and Gate 3 (GitHub Actions in `.github/`, described in `docs/testing/CI_PIPELINE.md`, report `docs/handoff/PHASE_06_GATE_3_REPORT.md`) are complete **locally**. **The workflows have never run on GitHub; do not claim CI passes.** Owner decisions: publish only `main` when authorised; keep the experimental branches local and unmerged; keep history and author identity; no `Claude-Session` trailer on new commits. Nothing is pushed and no remote exists. The next step is Gate 4 (publication), which needs the owner's explicit approval; its exact steps are in section 6 of the Gate 3 report. Things that will bite: the e2e tooling takes `E2E_SQL_*` for SQL authentication (CI) and Windows authentication otherwise; changing an npm override means editing `APPROVED` in `.github/scripts/check-overrides.mjs`; the README's `dotnet user-secrets` commands touch the maintainer's real secrets store, so verify setup with environment variables instead.

## Business simulation and visual showcase (2026-12-21)

Merged into `main` as PR #10 (owner-approved, 2026-12-21; the throw-away databases `ECommerce_Test_SimCheck` and `ECommerce_Test_Baseline` were dropped, all backups kept). What exists and how to work with it:

- **Data:** `ECommerce_Dev` holds a synthetic year (100 customers, 500 orders, 15 coupons); method, numbers, safety and limits in [BUSINESS_SIMULATION.md](../business-workflows/BUSINESS_SIMULATION.md). The database carries an extended property `TesselBusinessSimulation`; `tools/business-simulation/simulate.mjs` refuses to run again against it. To start over, restore a backup (outside the repository, `C:\Dev-backups\`) with `RESTORE DATABASE ... WITH REPLACE` in single-user mode, which also signs administrators out.
- **Verify any time:** `tools/reconciliation/reconcile-orders.sql` (33 rules) and `tools/business-simulation/verify.sql` (12 checks, plus counts); both are read-only.
- **Screenshots:** `tools/business-simulation/capture-showcase.mjs` (needs the app running and an administrator signed in to a Chromium with remote debugging). The payment page and order confirmation need a real new order, so `capture-order-flow.mjs` takes them on an isolated restored copy (`restore-copy.sh`, `start-sim-api.sh` with `STORAGE_DIR`, a second dev server on another port) and refuses `ECommerce_Dev`; `compare-baseline.sql` takes `-v BaselineDb=... TargetDb=...`; docs are generated by `build-showcase-docs.mjs`; links are checked by `check-docs.mjs`.
- **Local only, never committed:** `tools/business-simulation/.local/` (demo-customer password, time-shift SQL, logs). Application code was not changed.
- **Not done:** Gate 5; a returns workflow does not exist, so none is simulated.
