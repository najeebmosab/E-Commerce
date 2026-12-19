# Stage 09 Plan: Integration, Hardening and Final Implementation Closure

**Status:** Prepared 2026-12-19 for owner approval. **Nothing in this plan has been executed.** Stage 09 is not started, nothing is pushed or deployed, `ECommerce_Dev` is untouched.
**Baseline:** Stages 01 to 08 are closed. Final Stage 08 revision `d8a7b45` (DEC-090).
**Roadmap source:** [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md#stage-09--integration-hardening-implementation-closure). Stage 09 closes Phase 04. It is **not** the independent review (Phase 05) and **not** deployment (Phase 06).

Stage 09 adds **no product feature**. It verifies, removes leftovers, hardens, documents, and decides whether the project is portfolio-ready.

## 1. Recovered state

| Item | State |
|---|---|
| Git | `main`, 103 commits, working tree clean at `d8a7b45`, no remote, 1,646 tracked files, `.git` 85 MB. Git needs `safe.directory` for this folder (owned by Administrators); do not change global config without the owner |
| Last full runs (Stage 08) | 458 backend, 247 frontend, browser suite (393 passed, 6 failed then fixed, 13 opt-in skipped), 7 production-build checks, reconciliation 33 rules at 0 |
| Backend | .NET 10 SDK 10.0.300; Api, Application, Domain, Infrastructure; unit and integration tests; `dotnet list package --vulnerable`: **none** (checked 2026-12-19) |
| Frontend | Angular 21.2.27, Bootstrap-based design system (36 components), no PrimeNG, no chart library |
| Open register | SE-001, PF-001 to PF-003, "PF-004" (dashboard), single `mergeKey`, DV-01 to DV-06, `[null]` options, SEC7-01 to 03, D8-07 |
| Security tests implemented | SEC-01 to SEC-16 and SEC-20 are assigned to Stages 01 to 08 (the plan's header lists only SEC-01 to 06, 08 and 20 as implemented; Stage 09 confirms which of SEC-07 to 16 exist as tests); **SEC-17, 18, 19 (production headers part), 21 (every stage), 22, 23 are Stage 09** |

### Inconsistencies found while reconciling (to correct in Stage 09, documentation only)

1. **Two different "PF-004".** [PERFORMANCE_FINDINGS.md](../reports/PERFORMANCE_FINDINGS.md) defines PF-004 as *picture size, resolved (DEC-070)*. PROJECT_STATUS, NEXT_TASKS and the Stage 08 reports use PF-004 for the *dashboard summary p95*. Proposal: keep PF-004 = picture size (resolved) and rename the dashboard finding **PF-005**. The measurement below uses "PF-005 (dashboard)"; the owner's list "PF-001 to PF-004" is read as PF-001 to PF-003 plus the dashboard finding.
2. [PERFORMANCE_FINDINGS.md](../reports/PERFORMANCE_FINDINGS.md) has no entry for the dashboard finding or for Stage 05 to 08 measurements; it should.
3. [SECURITY_EXCEPTIONS.md](../security/SECURITY_EXCEPTIONS.md) review table lists no review at Stages 06, 07 and 08 closure (last: Stage 06 verification). A line is owed for each; this plan records the 2026-12-19 result (section 5).
4. PROJECT_STATUS still has roadmap rows "04 / Stage 09 Features, Not started" (wrong label) and the Stage 08 test line says the browser tests were "run in batches" for Stage 07.
5. MAIN_AGENT_HANDOFF.md is under `docs/handoff/` and its header text still describes Stage 06/07 state; IMPLEMENTATION_ROADMAP.md is under `docs/implementation/`. Refresh both at closure.
6. `SECURITY_TEST_PLAN.md` header says only SEC-01 to 06, 08, 20 are implemented; verify and update for SEC-07 to SEC-16.
7. **Repository leftovers (to verify, then remove):** `frontend/product-editor.page.html` and `frontend/product-editor.page.scss` sit at the frontend root and are tracked; they look like misplaced copies of the product editor. `.mcp.json` is tracked (local tooling, no secret seen, but not portfolio content). `backend/TestResults/`, `frontend/coverage/`, `frontend/dist/` exist locally but are ignored.

## 2. Exact Stage 09 scope

**In scope**

- One complete, single-revision verification (section 3).
- Re-measurement and recording of performance findings (section 4).
- Security checklist: SEC-17, 18, 19, 21, 22, 23; authorization matrix; production configuration review (section 5).
- SE-001 re-evaluation (section 6).
- Log and diagnostics review (section 7).
- Automated accessibility, responsive, language, theme pass (section 8).
- Code and architecture review with **only material fixes** (section 9).
- Read-only database reconciliation (section 10).
- README and developer documentation, known-issues list (section 11).
- Portfolio-readiness assessment (section 12).
- Fixing defects the above finds, **only** if Blocking or High, or Medium and cheap, each with a regression test.

**Out of scope (needs a new owner decision, not done in Stage 09)**

New features; real payment provider or real e-mail; caching, indexes or migrations without a measured blocker; server-side rendering; major dependency upgrades; style-only refactors; deployment; Git push; hosting; real-device, screen-reader or native-language review (these stay documented as manual/deferred unless the owner arranges them); WCAG conformance claims.

**Deliverables:** `docs/reports/STAGE_09_TEST_REPORT.md`, `STAGE_09_SECURITY_REVIEW_REPORT.md`, `STAGE_09_PERFORMANCE_REPORT.md`, `STAGE_09_REVIEW_REPORT.md`, `STAGE_09_DEFECTS.md`, `KNOWN_ISSUES.md`, `STAGE_09_CLOSURE_REPORT.md`; updates to PROJECT_STATUS, NEXT_TASKS, DECISIONS, handoff, README, security exception register, performance findings, QUALITY_GATES deferred table.

## 3. Verification sequence

Ordering rule: **cheap and read-only first; fixes before the final run; one frozen revision for the final run.** Any code change after the freeze restarts section 3.6.

| Step | Work | Exit |
|---|---|---|
| 3.0 Preconditions | Owner approval of this plan; clean tree at `d8a7b45`; SQL Server up; ports 7080 and 4200 free; no leftover servers; record SDK, Node, npm, browser versions | Environment recorded |
| 3.1 Static review (read-only) | Code and architecture review (section 9), documentation inventory, secret scan (SEC-17), dependency audits (SEC-21), SE-001 check, log-config review (section 7) | Findings list with severity |
| 3.2 Owner checkpoint | Present findings that need decisions (section 14) before changes | Decisions recorded as DEC-091+ |
| 3.3 Fix pass | Fix only items classed "must fix before implementation closure". Small commits, each with a test. Documentation and leftover removal (section 9) | Fixes listed in the defect register |
| 3.4 **Freeze** | Record the final revision hash `R`; tree clean. Nothing but test reports and documentation may change afterwards | `R` recorded |
| 3.5 Dev-database prerequisites | Confirm `ECommerce_Dev` exists, migrations are applied (read-only check of `__EFMigrationsHistory`); do **not** reset it | Confirmed |
| 3.6 Full run on `R` | In this order, one step at a time (8 GB machine): (a) `dotnet restore --locked-mode`, build Release with warnings as errors; (b) backend unit then integration tests (own `ECommerce_Test_*` databases); (c) frontend lint, unit tests, production build; (d) browser suite against Debug stack, run **as one invocation if memory allows** (Stage 07/08 used batches; document why if batches are needed), one worker; (e) production-build browser checks (7); (f) accessibility/responsive/language matrix (section 8); (g) performance (section 4); (h) security tests SEC-17 to 23 (section 5); (i) read-only reconciliation (section 10) | All green, or failures triaged |
| 3.7 Cross-stage journeys | The scenarios in 3.8 run end to end as browser tests | See 3.8 |
| 3.8 Reconcile and report | Tests counts, deltas against Stage 08 (458 / 247 / 393+), reports, status documents | Reports written |
| 3.9 Closure proposal | Owner decision to close Phase 04 | DEC |

A failing test is investigated, not re-run until green. A flaky test is recorded as flaky with the evidence; a test that fails once and passes twice is **not** called passing without a cause.

### 3.8 Cross-stage integration scenarios (end to end, one browser test each)

| # | Journey | Stages touched |
|---|---|---|
| J1 | Guest browses catalog, searches, filters, opens product, adds variant to cart; registers; guest cart merges; language switched to Arabic mid-journey, cart kept (AC-NFR-11) | 02, 03, 04, 06 |
| J2 | Customer adds address, checks out with a coupon and cash on delivery; confirmation, order history, invoice; stock decreased; coupon use counted; e-mail `.eml` queued | 05, 06, 07 |
| J3 | Customer pays with sandbox electronic payment (signed webhook); admin sees paid order; admin fulfils (status transitions); customer sees the new state | 07, 08 |
| J4 | Customer cancels an unpaid or pending order: stock restored, coupon use returned, refund flag handled by admin only where payment was captured | 05, 07 |
| J5 | Late or duplicate payment webhook after cancellation: order unchanged, flagged for refund, admin records refund once | 07 |
| J6 | Admin creates category, brand, product, variant, picture; adjusts stock; low-stock appears on the dashboard; product visible in storefront; archive hides it | 04, 05, 08 |
| J7 | Two customers buy the last unit concurrently: exactly one succeeds, stock never negative (AC-INV-05) | 05, 07 |
| J8 | Admin deactivates a customer: sessions revoked, sign-in refused, reactivate restores; Admin id answers 404; actions appear in the activity log; settings change affects new orders only | 02, 08 |
| J9 | Session behaviour: access expiry, refresh rotation, reuse detection, sign-out revokes, password reset revokes sessions | 02 |
| J10 | Customer cannot reach admin routes or another customer's orders/addresses/cart by id (IDOR) | all |

Coverage check: each existing browser test is mapped to J1 to J10 or to a page in `PAGE_INVENTORY.md`; missing journeys are added as tests (not as features). Add only what is missing; do not duplicate the existing 400+ tests.

### Acceptance mapping (roadmap)

AC-NFR-01, 03, 05, 07, 08, 09, 11, 14, 15, 16, 17 are checked one by one in the test report with a status: **Met / Met with limit / Not met / Not verifiable here**. AC-NFR-16 is expected to read "Not met" for LCP (PF-003) and is an owner decision (section 14). AC-NFR-18 is prepared, deployed in Phase 06.

## 4. Performance plan

No caching, index, migration or architecture change **unless** a measurement shows a genuine release blocker (a target missed on a Release build under the defined load that is also missed on retest). Results are recorded as found. Targets are **not** edited to make results pass.

Machine: the development laptop (i5-8250U, 4 cores, 8 GB). Figures are laptop figures, not production figures; the deployment environment re-measure stays a Phase 06 item.

### 4.1 Common method

- Release API build, SQL Server local, production frontend build behind the project's local gzip server (`tools/performance/serve.mjs`), one throwaway database per dataset; `ECommerce_Dev` not used for load.
- Nothing else heavy running; same machine state; laptop on power; three full runs per measure; **report all three**, median of p95, and the range.
- 20 warm-up requests discarded; 200 measured requests unless stated.
- Datasets: 500 products / 1,500 variants (`catalog-data.sql`); dashboard data set (`dashboard-data.sql`); sign-in with the 21+ test users. Record row counts in the report.
- Both **sequential** (concurrency 1) and **concurrent** (10) runs.
- Debug vs Release: Release is the verdict; Debug is recorded **only** for the dashboard so that the Stage 08 figure (666 ms Debug) is comparable.

### 4.2 Measures

| ID | What | Endpoint / page | Load | Threshold (existing target) | Verdict rule |
|---|---|---|---|---|---|
| PF-001 | Sign-in | `POST /api/v1/auth/sign-in` (use the actual route from `openapi.yaml`) | 200 req, 1 and 10 at once, 3 runs | p95 ≤ 800 ms (10 concurrent) | Pass if all three runs ≤ 800; any miss keeps **FAIL**. Same CPU-bound cause as before expected (210,000 PBKDF2 iterations). Hash cost not changed |
| PF-002 | Total Blocking Time | `/`, `/sign-in`, `/register`, `/products`, `/products/{slug}`, `/cart`, `/checkout`, plus an administration page with stubbed session | Lighthouse 12.8.2 mobile preset (slow 4G, 4× CPU), cold cache, 3 runs, median | TBT ≤ 300 ms | Pass if median ≤ 300 on each page |
| PF-003 | Largest Contentful Paint | `/products`, `/products/{slug}` | Same Lighthouse method, 3 runs | LCP ≤ 2.5 s (AC-NFR-16) | Expected **FAIL** (was 4.0 to 4.5 s). Record, no fix; section 14 decision |
| PF-004 | Picture sizes | `/products` on a 2× phone profile; image request sizes | One run, byte count | List page pictures ≤ 171 KB as in DEC-070 | Regression check only |
| PF-005 (dashboard, "PF-004" in Stage 08 documents) | Dashboard | `GET /api/v1/admin/dashboard/summary`, `…/series?days=7` and `30` | 200 req, 1 and 10 at once, Release **and** Debug, 3 runs | p95 ≤ 500 ms (read API target) | Single-request figure is the target of record; 10 at once is stress. Under owner decision DEC-090 a miss under 10-at-once is **recorded, not a blocker**; a miss at 1 at once would be a blocker |
| API-READ | Read endpoints not yet measured | Product list, detail, categories, brands, cart (get), orders list (customer), admin orders list, admin coupons, inventory list, customers list, activity log, settings | 200 req, 10 at once | p95 ≤ 500 ms for 95% of read requests (AC-NFR-16) | Closes the "Stage 06/07 endpoints not measured" item |
| SQL | Slowest statement | `sys.dm_exec_query_stats` after the run | | ≤ 100 ms (QUALITY_GATES) | Record top 5 |
| BUNDLE | Initial JS | Production build | | ≤ 300 KB compressed; component gallery absent | Check size budget output |

### 4.3 Reporting

`STAGE_09_PERFORMANCE_REPORT.md`: dataset sizes, command lines, raw p50/p95/max per run, machine and noise note, a table "target / measured / verdict", and the updated [PERFORMANCE_FINDINGS.md](../reports/PERFORMANCE_FINDINGS.md) with the PF numbering corrected. If a measurement shows a blocker, the proposal (index, short cache) goes to the owner **with the evidence**; it is not applied in Stage 09 without approval.

## 5. Security plan

Method: tests run against the real API and SQL Server where possible; static review of code and configuration otherwise. Each finding is classified (section 5.2). No exploit against anything but the local test stack.

### 5.1 Checklist

| Area | Check | How | Reference |
|---|---|---|---|
| SEC-17 | Secret scan of repository **and full history** (all 103 commits): private keys, connection strings with passwords, tokens, the gateway secret, JWT keys. App start without a signing key fails; start in Production without gateway secret fails | `git log -p` search plus pattern scan (gitleaks-style patterns by script, no new package; if a scanner binary is wanted, owner approval); startup tests | TH-10 |
| SEC-18 | After a full test run, search backend logs, test output and error responses for passwords, tokens, refresh cookies, payment signatures, e-mail addresses, stack traces | Run with logging captured to a file; regex search; response check on forced 400/401/403/404/409/500 | TH-11 |
| SEC-19 | Product name, address, coupon, customer name containing `<script>`, `"><img onerror>`: rendered as text in storefront, admin, `.eml`; response headers on API and frontend host: CSP (no inline script), `X-Content-Type-Options`, `Referrer-Policy`, frame protection, HSTS (Production), `Cache-Control: no-store` on private responses | Browser tests and `curl` on a Production-environment API | TH-12 |
| SEC-20 | Re-run CSRF/Origin tests on refresh and sign-out | Existing | |
| SEC-21 | `npm audit` (all and `--omit=dev`) for `frontend/` and `e2e/`; `dotnet list package --vulnerable --include-transitive`; licence check (`THIRD_PARTY_NOTICES.md` current; no PrimeNG/PrimeUI); `packages.lock.json` and `package-lock.json` integrity | Commands | TH-14 |
| SEC-22 | OWASP Top 10 (2021) checklist: one row per category with evidence and a verdict | Document in the security report | AC-NFR-07 |
| SEC-23 | Runtime database login cannot alter schema or delete audit rows | See note below | |
| Authorization matrix | Generate the list of every route from `openapi.yaml` and the controllers; for each, run anonymous / Customer / other Customer / Admin and compare with [AUTHORIZATION_MATRIX.md](../security/AUTHORIZATION_MATRIX.md). A test fails if a route is not in the matrix. Includes the "Admin id returns 404 on customer routes" rule | Parameterised integration test | |
| IDOR / ownership | Orders, addresses, cart, invoices, payments, payment sessions, pictures of draft products by id | Two-customer tests | |
| Authentication / session | Password policy, lockout, enumeration-safe responses (unknown vs known e-mail; timing already covered by decoy hash), cookie flags (`HttpOnly`, `Secure` in Production, `SameSite`), access-token lifetime, refresh rotation, reuse detection (the 10-second window and O-005), sign-out and password reset revoke, deactivation revokes | Existing tests plus a Production-config run | DV-06 |
| Rate limits | Global 300 per minute per client; sign-in, registration, password recovery, coupon quote (20/min), webhook; behaviour behind a proxy (forwarded headers) | Tests plus configuration review | SEC7-01, SEC7-02 |
| CORS | Development policy only; **none** in Production; no wildcard with credentials | Production-environment request with foreign `Origin` | |
| Webhook / payment | HMAC-SHA256, 300 s window, replay (event and transaction uniqueness), amount/currency check, tampered body, wrong secret; simulator **cannot** start in Production; no secret in logs, DB, responses or `.eml` | Existing plus Production startup tests | DEC-081 |
| File uploads | Renamed script, SVG, oversized, 30-megapixel, `../` names, `/media/` traversal, content-type fixed, random names; SkiaSharp package current | SEC-15, SEC-16 re-run | TH-09 |
| Admin protections | Admin cannot be deactivated or edited through customer routes; last-admin protection; audit rows written for every admin mutation; activity log has no write route | Tests and route review | DEC-087 |
| Production configuration | `appsettings.json` has no secret or default key; Production fails to start on missing keys; `AllowedHosts` is `localhost` and must be set per host; Swagger/OpenAPI only in Development; detailed errors off; HSTS on; HTTPS redirect; Development-only diagnostics (gallery, simulator, `.eml` sender, development CORS) off | Start the API with `ASPNETCORE_ENVIRONMENT=Production` and a scratch configuration; record each behaviour | SEC-17 |
| Error handling | One error format; no 5xx from user input (AC-NFR-05): fuzz each write endpoint with null, empty, oversize, wrong types, `[null]` arrays, huge numbers, invalid enum | Table-driven integration test (finds the `[null]` class of defect everywhere, not just in options) | S6-04 |
| Frontend | No `innerHTML` with data; no tokens in `localStorage`/`sessionStorage` other than the documented payment attempt key (SEC7-03); no source maps or gallery in production bundle; no inline scripts | Grep, bundle inspection | |
| Test-data hygiene | Seed users and passwords documented only as local-development values, none usable in a deployment | Review | |

**SEC-23 note.** Today the application database login used in development is probably a high-privilege or integrated account. The plan: (1) review what the runtime connection can do; (2) in a **throwaway** database create a restricted login, run the application's test subset, and attempt `ALTER TABLE` and `DELETE FROM AuditLog`; (3) record the SQL needed in the deployment documentation. If the schema was not designed for a restricted login (for example migrations run at start-up), document it as a **deployment requirement** (dedicated migration login and a runtime login), not as a code change.

### 5.2 Classification of outcomes

| Class | Meaning | Handling |
|---|---|---|
| **Genuine blocker** | Exploitable by an unprivileged actor, or leaks other users' data or secrets, or makes money/stock inconsistent | Fix in Stage 09 with a regression test; Stage 09 cannot close without it |
| **Accepted risk** | Known, low impact, owner-accepted, recorded with reasoning | Entry in the known-issues list (and the exception register if it is a vulnerability) |
| **Development-only issue** | Present only in Development configuration (simulator, `.eml`, CORS, OpenAPI) | Verified absent in Production; documented |
| **Deployment requirement** | Needs host action: HTTPS, forwarded headers, secrets, dedicated DB logins, backups, real e-mail | Listed in a deployment checklist in README/docs; blocks Phase 06, not Stage 09 |

## 6. SE-001 re-evaluation (performed read-only on 2026-12-19)

| Question | Finding |
|---|---|
| Does the issue still exist? | **Yes.** `npm audit` in `frontend/`: 19 findings (1 high, 18 moderate, 0 critical; the register recorded 18 = 1 + 17). `npm audit --omit=dev`: 0. `dotnet list package --vulnerable --include-transitive`: none. Installed: `@angular/cli` 21.2.33, `pacote` 21.5.1, `tar` 7.5.24 (via `pacote` and via `@npmcli/run-script` → `node-gyp` 12.4.0) |
| Is a compatible fix available? | **Not for the high finding.** Newer releases exist but none clears it: `@angular/cli` **21.2.34** (the latest 21; still depends on `pacote` 21.5.1, so `tar` 7); `@angular/cli` **22.3.2** (a **major** upgrade) depends on `pacote` 22.0.2, which still requires `tar ^7.4.3`; only the `node-gyp` branch moves to `tar` 8 (via `@npmcli/run-script` 11, `node-gyp` 13). The audit lists the advisory range as `tar <=8.0.1`, so a `tar` 8 release newer than 8.0.1 is the fix and the chain through `pacote` would still hold 7. Forcing it with `overrides` remains unsupported |
| New observation | Patch releases of Angular itself are available: framework 21.2.28 (installed 21.2.27), CLI and build 21.2.34 (installed 21.2.33). They are same-major patches; they do not fix SE-001 but may carry fixes |
| Does a fix change application code/tooling materially? | Angular 22 would change the framework major version (Angular 21's security support ends June 2027, so a move is eventually needed; no urgency), tool engines (Node `^22.22.3 \|\| ^24.15.0 \|\| >=26`; installed Node 24.8.0 does **not** satisfy `^24.15.0`, so a Node update is also required), probably TypeScript and `angular-eslint`/`@ng-bootstrap`/`@ngx-translate` compatibility. That is a migration with a full re-verification, not a tooling bump |
| Blocks public deployment? | **The vulnerability does not reach production** (not in the browser bundle, not on the server; reachable only by running `ng add`/`ng update`/`node-gyp` fetches on a developer machine). SE-001's own rule nevertheless says it **expires before public deployment** unless the owner makes a newly assessed release decision. Recommendation: the owner re-decides at closure of Stage 09 with this evidence; I propose "accepted for a portfolio repository, documented, with compensating controls" and a re-check before any real hosting |

**Actions in Stage 09:** run the audits again on the frozen revision and add the missing review lines (Stages 06, 07, 08, 09). **No dependency is changed automatically.**

**Owner approval requested, none applied:**
- (A) Same-major **patch** bump (Angular 21.2.28/21.2.34, Prettier, typescript-eslint, etc.) before the freeze: changes `package-lock.json`, requires the full run on the new lock file; low risk; recommended but optional.
- (B) **Major** upgrade to Angular 22 (plus Node update): **not recommended inside Stage 09**; it would reopen verification of the entire frontend and it does not remove the `pacote`→`tar` 7 path. Own stage if the owner wants it.
- The other outdated majors (`eslint` 10, `typescript` 7, `vitest` 5, `sass` 2, `@ng-bootstrap` 21, `@ngx-translate` 18) are **not** touched.

## 7. Logs and diagnostics

| Check | Method |
|---|---|
| Backend log content | Capture console and file logs for a complete run in Development **and** a Production-environment smoke run; search for password, token, `Authorization`, cookie, `Set-Cookie`, signature, `X-Signature`, e-mail address patterns, message bodies, connection string, stack traces in responses |
| Log levels | `appsettings.json` default `Information`, `Microsoft.AspNetCore` and EF `Warning`. Confirm EF command logging and `EnableSensitiveDataLogging` are not enabled (grep) and that Production does not log request bodies |
| Backend `Log*` usage | There are no `LogInformation`/`LogDebug` calls in `backend/src` (checked); the review confirms what is logged by middleware (errors, rate limiting, webhook rejections) and that rejected webhooks log reason code, not payload |
| Frontend console | Browser tests already fail on unexpected console errors; add an assertion in the production-build checks that there are **no** `console.*` messages on the main journeys. No `console.log` found in `frontend/src` outside specs (checked) |
| Network | No requests to third-party origins (already stated for Lighthouse; re-check in the production run) |
| Development-only diagnostics | OpenAPI document, component gallery, simulator, `.eml` sender, development CORS, detailed errors: each confirmed off under `Production` |
| Audit/activity log | No correlation ids, IPs or customer data in the activity log (Stage 08 review); re-spot-check by query |
| `.eml` files | Contain no token, password or signature (SEC-18 extends to them) |

## 8. Accessibility, responsive, languages

Automated, in the existing Playwright (Chromium) suite with axe checks. Matrix:

- Languages: EN, AR, HE (RTL for AR/HE, LTR for EN); themes: light, dark; widths 320, 390, 768, 1440 (AC-NFR-08 also names 430, 1024, 1920 and 3840; run these on a **smaller page subset** so that the roadmap criterion is honoured: home, products, product, cart, checkout, admin dashboard).
- Page set: every route in `PAGE_INVENTORY.md`, grouped (storefront, account, checkout/payment, admin lists, admin editors, dialogs, error/404/forbidden).
- Checks: axe (serious and critical = fail; moderate recorded), no horizontal page scroll, 200% text reflow at 320 px (already present for administration; extend to storefront and checkout), focus visible, focus trap and return in dialogs, `Escape` closes, tab order, skip link, `lang` and `dir` set, keyboard-only completion of **checkout** and **product management** (AC-NFR-09), contrast in both themes (axe plus the token checks), loading/empty/error states exist (AC-NFR-14), every translation key present in all three languages (script compares key sets; also checks for untranslated English strings in AR/HE where not intended), numbers/SKUs/prices readable in RTL.
- Do not batch screenshots into the repo beyond a representative set for the README (section 12).

**Stays documented as manual or deferred (not verified, will be stated plainly):** DV-01 native Arabic and Hebrew review; DV-02 screen reader (NVDA/Narrator); DV-04 real devices (Android, iPhone); DV-05 Firefox and WebKit (the Playwright WebKit/Firefox run is **optional** and possible without hardware if browsers can be installed; the owner decides); DV-03 coverage floors (no coverage tool approved; `@vitest/coverage-v8` is present in the frontend, which may allow the frontend figure; backend coverage tool needs approval).

**Wording rule:** the reports say "no automatically detectable serious or critical violations on the tested pages", never "WCAG compliant".

## 9. Code and architecture review

Read-only first; changes only when material.

| Topic | Method | Candidates already seen |
|---|---|---|
| Dead and unused code | Compiler warnings, `ng build` unused-component output, ESLint `no-unused-*`, search for services/components with no references, unused i18n keys (script), unused DTOs | `frontend/product-editor.page.html` and `.scss` at the frontend root (tracked, look misplaced) |
| Temporary or debug files | `git ls-files` review: root helper scripts, `.mcp.json`, committed screenshots, `frontend/dev-assets` (gallery only; confirm excluded from production build), `docs/design/concepts` (sizeable design history) | `.mcp.json`, stray root files |
| TODO/FIXME/HACK | Search `backend/src`, `frontend/src`, `e2e`, `tools`: **none found** (checked, 0 matches) | |
| Large files | Largest source files are 290 to 410 lines (`AccountService` 410, `OrderService` 393, `VariantService` 358, `DemoCatalogExpander` 332); none looks problematic; review `DemoCatalogExpander` (demo-seed code in Infrastructure: confirm it cannot run in Production or on a normal start) | |
| Duplicate logic | Duplicated regex and validation (e-mail, phone, postal code, SKU, slug, coupon code) between frontend and backend and between services; shared constants; money rounding; Asia/Jerusalem day boundaries (one implementation) | |
| Naming | `Stage`-numbered names in code or UI, inconsistent plurals, route/DTO name mismatches | |
| Architecture rules | Domain references nothing; Application references Domain only; no EF Core in controllers; no business logic in controllers; lock order (user, cart, order, stock ascending, coupon) used in every writer; single stock writer (`IStockWriter`) and coupon writer; no direct `UPDATE` of stock outside it | Architecture test or script (NetArchTest-style via reflection without new packages) |
| Unsafe shortcuts | `AllowAnyOrigin`, `TrustServerCertificate`, `#pragma warning disable`, `any` casts, `!` non-null assertions in the frontend, empty `catch`, `async void`, `.Result`/`.Wait()`, unbounded queries (`ToList` with no paging), missing `CancellationToken` | |
| Error handling | Every controller maps to the single error format; every frontend request path has an error state; unhandled promise paths | |
| Unnecessary abstraction | Interfaces with a single implementation and no seam purpose | Only report |

**Rule:** a change is made only if it fixes a defect, removes a security or correctness risk, deletes dead/leftover files, or removes duplication of **business or validation rules**. Style, formatting and "nicer structure" are recorded and left alone.

## 10. Database reconciliation (read-only)

Against a **copy**: the run uses the browser-test and integration-test databases at the end of the final run before they are dropped (or a restored backup of `ECommerce_Dev` into a scratch database, if the owner wants the development data checked). `ECommerce_Dev` itself is only read with `SELECT`; it is never reset, migrated or written.

The existing script `tools/reconciliation/reconcile-orders.sql` has **33 rules at 0**. Extend it with rules (each a query that returns violating rows; expectation 0):

| Area | Example rules |
|---|---|
| Stock | `OnHand` equals the sum of movements per variant; no negative stock; reserved ≤ on hand; every adjustment has a reason and an actor |
| Movements | Every order line has the matching movement(s); a cancelled order has the reversing movements exactly once |
| Coupons | `UsedCount` equals the number of non-cancelled orders using the coupon; no coupon over its limit; no use after expiry date at order time |
| Orders | Totals equal lines + delivery − discount + tax per snapshot; status history is a valid path in the state machine; order numbers unique; address and price snapshots present |
| Payments | One captured payment per paid order at most; amount equals order total; currency ILS; webhook events unique; no payment on a cancelled order unless flagged for refund |
| Refunds | Refund amount ≤ captured; only one applied refund per flagged order; "needs refund" cleared after refund |
| Invoices | One per eligible order; number unique and gap-free per rule; amounts equal order |
| E-mail queue | One row per order and event; none in Production; states valid |
| Customers | Deactivated users have no active sessions; Admin users never appear as customers; every cart belongs to a user or a guest key |
| Settings | Exactly one settings row; values within CHECK ranges; `rowVersion` present |
| Audit trail | Every admin mutation has an audit row; no audit row updated or deleted; no personal data in details |
| Orphans | Foreign key orphans impossible by constraint; list tables without a foreign key and check them by query |

Output is a rule table with counts, in `STAGE_09_TEST_REPORT.md`.

## 11. Documentation plan

[README.md](../../README.md) (9.5 KB) already covers technology, requirements, setup, first administrator, run, build and test, troubleshooting, layout and documentation links. Gaps to fill:

| Item | Action |
|---|---|
| Overview and screenshots | Project description, feature summary, **roles** (Guest, Customer, Admin), major functionality by area, screenshot set (section 12) |
| Prerequisites | Exact versions: .NET SDK 10.0.300 (`global.json`), Node and npm used (24.8.0), SQL Server edition and instance name, Chromium for Playwright; Windows PowerShell 7 for `test.ps1` |
| Database | Create database, apply migrations, demo data (`demo-catalog`), what is **never** done (no reset of `ECommerce_Dev`) |
| User secrets | Names of the keys needed (JWT signing key, `Payments:GatewaySecret`, connection string), **no values**; how to generate; what happens when missing |
| Commands | One table: backend build/test, frontend lint/test/build, E2E, production-build checks, `./test.ps1`, reconciliation, performance tools |
| Architecture | One page with a diagram of the layers, the lock order, the payment webhook flow; link to ADR-001 to ADR-010 |
| Project structure | Updated tree incl. `e2e/`, `tools/`, `docs/` |
| Known limitations and `KNOWN_ISSUES.md` | Single `mergeKey`; sandbox payments only; local `.eml` only; Chromium-only testing; performance figures from one laptop; LCP; not WCAG-certified; no screen reader/native review |
| Security notes | Summary of controls, sandbox payment disclaimer, reporting contact |
| Deployment prerequisites | Checklist from NEXT_TASKS "Before Deployment" (HTTPS, forwarded headers, secrets store, real e-mail, dedicated SQL logins, backups of database **and** `Storage:Folder`, translation-file cache rule, serving the frontend build, SkiaSharp on Linux, `3rdpartylicenses.txt`) |
| Staleness | PROJECT_STATUS, NEXT_TASKS, handoff, roadmap, QUALITY_GATES deferred table, SECURITY_TEST_PLAN header, PERFORMANCE_FINDINGS numbering |
| API docs | Regenerate `openapi.yaml` and `API_ENDPOINTS.md` with the existing tools; check that they match the controllers (a test or script diff) |

Rules: no credentials, no real e-mail addresses, no machine paths with the user name; new developer test: a fresh clone into a temp folder, following the README exactly, until the tests run (AC-NFR-17). Failures in that walk-through are README defects.

## 12. Portfolio-readiness criteria

"Ready to publish as a portfolio project" requires all **Must** rows; **Should** rows are recommended.

| # | Criterion | Level |
|---|---|---|
| P1 | Full run on one revision green; any failures explained | Must |
| P2 | No genuine security blocker open; SEC-17 clean over the **full Git history** | Must |
| P3 | SE-001 re-decided by the owner with the section 6 evidence | Must |
| P4 | README lets a new developer set up, test and run (AC-NFR-17), verified by the fresh-clone walk-through | Must |
| P5 | Known limitations and sandbox-payment disclaimer visible in README and in the UI payment screen | Must |
| P6 | No secrets, tokens, passwords, personal data in the repo or in fixtures; the demo administrator policy decided | Must |
| P7 | Git clean: no stray files, `.mcp.json` and `.claude/` decision made, no generated output, line endings consistent, final commit history acceptable (the history is 103 commits with stage-based messages; decision whether to publish as is or squash is the owner's) | Must |
| P8 | **A licence file** (none exists today) and `THIRD_PARTY_NOTICES.md` current; font licences (OFL texts exist in docs); product images/demo renders are original or licensed; the owner picks the licence | Must |
| P9 | Repository size acceptable: 85 MB `.git`, of which screenshots under `docs/` are the largest files (largest single PNG 776 KB). Decide which design/report screenshots to keep; prefer a curated `docs/screenshots` set for the README | Should |
| P10 | README has 6 to 10 curated screenshots (storefront EN light, AR RTL, dark, product, checkout, admin dashboard, mobile) from the final revision, with no personal data | Should |
| P11 | Architecture summary and tech stack in the README (section 11) | Must |
| P12 | Test summary with honest scope (counts, what is not covered) | Must |
| P13 | Demo limitations stated: single laptop measurements, no real payment, local e-mail files, no SSR (LCP) | Must |
| P14 | Nothing pushed until the owner approves the repository name, visibility and licence | Must |
| P15 | A short "what I would do next" list (SSR, real provider, coverage floors, native review, Angular 22) | Should |

Stage 09 **assesses** these criteria and prepares the repository. It does not push, create a remote, or deploy.

## 13. Classification of carried-over items

| Item | Class | Notes |
|---|---|---|
| SE-001 | **Must fix before public deployment** (or owner re-decision) | Not a production exposure; Stage 09 re-evaluates and asks the owner. No automatic upgrade |
| PF-001 sign-in p95 | **Must fix before public deployment** to measure on the host; acceptable documented limitation on the laptop | Hash cost unchanged; remedy is CPU |
| PF-002 blocking time | Must re-measure before public deployment; met on laptop | |
| PF-003 LCP 4.0 to 4.5 s | **Must fix before public deployment, or the owner re-decides the target** | Real fix is SSR/prerender (new packages, owner decision). Not a Stage 09 implementation item |
| PF-004 picture size | Resolved (regression check only) | |
| Dashboard p95 ("PF-004" in Stage 08 docs, PF-005 here) | Acceptable documented limitation (DEC-090) | Re-measure on host; a miss at one request at a time would escalate |
| Single `mergeKey` | Acceptable documented limitation | Capped at stock; write a test that documents the behaviour if absent |
| Real-device testing | Must fix before public deployment (DV-04); acceptable for a portfolio with an explicit note | Owner action |
| Non-Chromium testing | Must fix before public deployment (DV-05); optional automated Firefox/WebKit run in Stage 09 if the owner approves installing the browsers | |
| Screen-reader testing | Must fix before public deployment (DV-02); acceptable documented limitation for a portfolio | Owner action |
| Native Arabic/Hebrew review | Must fix before public deployment (DV-01); acceptable documented limitation for a portfolio | Owner action |
| Product options `[null]` | **Must fix before implementation closure** | Small fix, found by reading only, unverified: first reproduce with a test, then fix. Part of the error-handling fuzz test (AC-NFR-05) |
| SEC7-01 webhook open to internet | Acceptable documented limitation | By design; deployment requirement for a real provider (IP allow-list) |
| SEC7-02 coupon code guessing | Optional improvement; rate limit exists | Revisit if the fuzz run shows a practical issue |
| SEC7-03 `sessionStorage` attempt key | Acceptable documented limitation | |
| Stage 04 observations without change | Optional improvement (re-read once, confirm none is a blocker) | |
| D8-07 chart table view resets | Optional improvement | Cosmetic; fix only if trivial |
| `Microsoft.Extensions.DependencyInjection.Abstractions` patch 10.0.16 | Optional improvement | With the patch bump (A), if approved |
| DV-03 coverage floors | Must fix before implementation closure **or** owner waives | Needs a backend coverage tool (approval); otherwise record "not measured" |
| DV-06 reload during refresh forces sign-in | Acceptable documented limitation unless the owner wants a longer window | |
| Documentation inconsistencies (section 1) | Must fix before implementation closure | |
| Stray tracked files, missing LICENSE | Must fix before implementation closure (stray files) / before publication (LICENSE) | |

## 14. Genuine owner decisions required

1. **Approve this plan** and the freeze rule (one final revision `R`).
2. **PF-003 (LCP).** Options: (a) accept the 4 s figure for a client-rendered portfolio project and document it; (b) re-decide the target for client-rendered pages; (c) approve a separate stage for prerendering/SSR (new packages, Node hosting). Recommendation: (a) with documentation, (c) later if the demo is hosted.
3. **SE-001** at closure: accept for a portfolio repository with the controls, or hold until the Angular tooling clears it.
4. **Dependency patches (A)** before the freeze: yes/no. Recommendation: yes, one commit, because they make the final revision current; a lock-file change is a separate approval from the plan.
5. **Browsers:** install Firefox and WebKit for Playwright to run a smoke subset (DV-05)? Recommendation: yes if disk space allows; otherwise leave deferred.
6. **Coverage tool** (DV-03): approve a .NET coverage collector (for example `coverlet.collector`)? Otherwise "not measured".
7. **Repository publication choices** (decided now so the cleanup is done in Stage 09, executed in Phase 06): licence; whether `.mcp.json` and the design-concept history stay; whether the 103-commit history is published as is; whether the demo offers a demo administrator.
8. **Manual items the owner may arrange:** real-device check, native Arabic/Hebrew read, screen-reader run. None is required to **close** Stage 09 if documented as deferred.
9. **Closure rule:** Stage 09 closes when the Must rows of the closure checklist are met and the open items are classed; confirm it should **not** wait for the "before public deployment" items.

## 15. Stage 09 closure checklist

- [ ] One frozen revision `R`; full run on `R` green or triaged
- [ ] Reports written; counts compared with Stage 08
- [ ] Zero Blocking or High findings open; Medium either fixed or owner-accepted
- [ ] SEC-17 to 19 and SEC-21 to 23 recorded with evidence; authorization matrix test in the suite
- [ ] SE-001 and performance findings reviewed and updated (including the PF-004/PF-005 numbering)
- [ ] `[null]` options fixed and tested; fuzz test added
- [ ] Reconciliation extended and at 0
- [ ] README completed and verified by a fresh-clone walk-through
- [ ] Stray files removed; LICENSE decision recorded
- [ ] PROJECT_STATUS, NEXT_TASKS, DECISIONS, handoff, security register updated; known-issues list created
- [ ] Owner decision recorded to close Phase 04

## 16. Readiness to start

**Ready to start after the owner approves this plan** and answers at least decisions 1, 2 (can be deferred to the report), 4 and 7 (can be deferred to Phase 06). No blocker prevents starting: the tree is clean at `d8a7b45`, backends audits are clean, the test infrastructure exists. Items 4 to 6 each need approval **before** the step that depends on them; none is needed to begin steps 3.0 to 3.1.

## 17. Risk notes for the executor

- 8 GB memory: run one heavy step at a time; no parallel test runs; stop only the servers this stage started.
- Never reset or migrate `ECommerce_Dev`; tests use their own `ECommerce_Test_*` databases.
- Do not commit migration work or push; do not use `--force`; one commit per fix with the test.
- Measurements on a noisy laptop: repeat, report ranges, never choose the best run.
