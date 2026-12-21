# Phase 06: GitHub and Deployment, execution plan (prepared, NOT executed)

Status 2026-12-21. Prepared after the engineering audit closure (DEC-109). The owner approved **preparation** of a public GitHub publication (D5) and of a Live Demo with synthetic data, simulated payments and no real e-mail (D6). **Update: Gates 1-4 are done (Gate 4 on 2026-12-21, see [PHASE_06_GATE_4_REPORT.md](PHASE_06_GATE_4_REPORT.md)); Gate 5 is not started and nothing is deployed. The text below is the original plan.** Each numbered gate ends with a stop for the owner's explicit go-ahead. Facts about the repository below were checked on 2026-12-21 at `main`; "to check" marks what was not.

Related: [readiness plan](GITHUB_AND_LIVE_DEMO_READINESS_PLAN.md) (inventory), [audit section 18](../performance/PERFORMANCE_AUDIT.md), [SECURITY_EXCEPTIONS](../security/SECURITY_EXCEPTIONS.md), [DEPENDENCY_OVERRIDES](../security/DEPENDENCY_OVERRIDES.md).

## Verified starting facts

| Fact | Value |
|---|---|
| Branches | `main`, `perf/performance-audit`, `exp/ssr-prerender` (149 commits over all branches) |
| Remote | none |
| Author in history | one identity, 145 commits, a personal e-mail address in author and committer fields (the address itself is not repeated in this file) |
| Tracked files | 1,848; `docs/performance/raw` 1.4 MB |
| `.claude/`, `.mcp.json`, `.env*`, `secrets.json`, `.playwright-*` | ignored |
| Tracked config with credentials-shaped names | `appsettings.Development.json` (to review line by line in step 1.2) |
| Pattern scan of all 149 commits (private keys, AWS, GitHub tokens, `sk-` keys) | 0 hits (a rough regex scan, **not** a replacement for gitleaks) |
| CI | none (`.github/` absent) |
| Performance tool constant | `Perf-Audit-Pass-123!` is the password of synthetic users on throwaway test databases only |

## Gate 1: Repository safety (before any remote exists)

**Status: COMPLETE locally (2026-12-21, DEC-110). No leaks in history or tracked files. Results and findings F1-F7: [PHASE_06_GATE_1_REPORT.md](PHASE_06_GATE_1_REPORT.md). Open from this gate: the branch decision (F3). Gate 2 awaits the owner's go-ahead.**

1. **Secret scan of the final history.** Install `gitleaks` (owner approves the install) and run `gitleaks detect --log-opts="--all"`; also scan the working tree. Any finding: rotate first, then decide on a history rewrite. Record the result in `docs/security/`.
2. **Review tracked configuration** line by line: `appsettings*.json`, `launchSettings.json`, `e2e/` config, `tools/**`, scripts. Confirm only placeholders and local development values; the signing key, gateway secret and connection string come from user secrets or the environment.
3. **Author name and e-mail privacy (owner decision, blocking).** Options: (a) keep the identity as is (DEC-100, no rewrite; the e-mail becomes public and permanent); (b) rewrite history once before the first push with `git filter-repo --mailmap` to a GitHub `noreply` address and the chosen display name, and set `user.email` to it for new commits; (c) publish a squashed single-commit snapshot (loses the engineering history that is part of the portfolio value). Recommended: (b) if the owner wants the address private, done on a **copy** of the repository, verified, then used as the one that is pushed; the local original is kept untouched until the push is confirmed. A rewrite changes every commit id, so the commit ids quoted in the documents (`57b09ed`, `1ba7784` and others) must be mapped, or the references replaced by tags (see 1.5).
4. **Branches.** Push only `main`. `perf/performance-audit` and `exp/ssr-prerender` stay local unless the owner wants them public (the experiment branch can be pushed as a clearly named branch with a note that it is not merged and not recommended, D2).
5. **Tags.** Tag the evidence revisions (`audit-final-tested-57b09ed`, `audit-closure`) so the documentation can cite stable names.
6. **Root clean-up (D5).** Keep at the root: `README.md`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `KNOWN_ISSUES.md`, `.github/`. Move `PROJECT_STATUS.md`, `NEXT_TASKS.md` and `DECISIONS.md` to `docs/project/` (they are engineering evidence, noisy for a first-time visitor); fix links with a link-check pass. Raw performance data (1.4 MB) is small enough to publish as is; recommended: keep `docs/performance/raw/` (the claims in the audit can then be checked).
7. **Content review as a stranger:** names, comments and documents mentioning local paths (`C:\Dev`, user names), machine names or `.eml` samples with real addresses (to check with a search for the user profile path and for `@` addresses that are not `example.test`).

**Stop. Owner approves: author decision (1.3), root layout (1.6), branches (1.4).**

## Gate 2: Documentation and presentation

**Status: COMPLETE locally (2026-12-21, DEC-111).** New README, 16 implemented-application screenshots, verified architecture diagrams ([DIAGRAMS.md](../architecture/DIAGRAMS.md)), SECURITY.md, CONTRIBUTING.md, a documentation map and a re-verified third-party notices file. Gate 3 (CI) awaits the owner's go-ahead.

1. **README** (218 lines today): add a one-paragraph summary, a screenshot row (desktop and mobile storefront, product page, cart and checkout, admin order list, Arabic RTL page), a link to a hosted demo only if D6 is executed, the architecture diagram, the quality table (below), and an honest limitations list.
2. **Screenshots:** generated from the seeded demo catalog (never from a database with other data), light and dark if both exist; optimized images; alt text.
3. **Architecture documentation:** one diagram of the request flow and one of the order, stock, coupon, payment and outbox transaction order (DEC-080); at-least-once e-mail delivery (DEC-106) stated plainly; the process-local cache and limiter and the one-instance rule.
4. **Public performance summary** (one page, linked from README, derived from audit sections 17 and 18, not new numbers): single shared 4-core laptop, synthetic data, 242k orders; 7.26 M requests in a 2-hour run at 60 users with 0 5xx; **limits first**: mobile LCP 3.7-4.5 s and TBT above target, admin order list 0.8-1.4 s at saturation, at-least-once e-mail, one instance; "not production capacity".
5. **Licence and notices:** MIT is in place (DEC-094). Regenerate `THIRD_PARTY_NOTICES.md` after the final `npm ci` and `dotnet list package --include-transitive`, including the five overridden packages at their pinned versions; check fonts, icons and images in the demo catalog for licence and attribution.
6. `SECURITY.md` (how to report), `CONTRIBUTING.md` only if contributions are wanted, issue templates optional.

**Stop. Owner reviews the README, screenshots and the performance summary.**

## Gate 3: CI (the owner approved CI verification of the overrides, D1)

**Status: COMPLETE locally (2026-12-21, DEC-112). Workflows written and validated locally; they have NOT run on GitHub. Report: [PHASE_06_GATE_3_REPORT.md](PHASE_06_GATE_3_REPORT.md); design: [CI_PIPELINE.md](../testing/CI_PIPELINE.md). Gate 4 awaits explicit publication approval.**

`.github/workflows/ci.yml`, Node 24 and .NET 10 pinned, least-privilege `permissions: contents: read`, actions pinned by commit SHA, no secrets needed for tests:

1. **backend:** `dotnet restore`, `dotnet build -c Release`, `dotnet test` (needs SQL Server: the Linux `mssql/server:2022` service container with a generated `sa` password; the test project's database creation must be checked on Linux, not yet verified there).
2. **frontend:** `npm ci`, `npm run lint`, `npm run build`, `npm test`.
3. **overrides check (D1):** `npm audit --audit-level=high` (must be 0 with the overrides) and `npm ls semver tar css-what minimatch glob` with no `invalid` entry; fails the build on either.
4. **e2e:** Playwright Chromium suite on a schedule and on release tags (about 24 minutes locally), not on every push.
5. **secret scan:** gitleaks action on push and pull request.
6. Dependabot (version and security updates), grouped by ecosystem; each overrides change goes through the checks of 3.3.
7. After the first push: enable GitHub secret scanning, push protection, private vulnerability reporting, branch protection on `main` (DEC-101).
8. Optional, recommended: a 30-minute soak with handle sampling on the final build (closes the handle-trend question of audit 18.3) on a self-hosted or manual workflow, never on shared runners with real data.

**Stop. Owner reviews the first green run.**

## Gate 4: Publication (owner decision D5: public repository, name and description to approve)

1. Create the empty repository on GitHub (name, description, topics, **public**, no auto-added files). Never use a force push to `main` (blocked by the standing rules).
2. Add the remote, push `main` (and the approved tags and branches), confirm the CI is green.
3. Apply the settings of Gate 3.7, verify the README renders, links work, and the repository's own security tab shows no alerts.
4. Record the URL and commit in `PROJECT_STATUS.md` and `DECISIONS.md`.

**Stop before this gate: explicit owner approval of the push.**

## Gate 5: Live demo (owner decision D6: synthetic data, simulated payments, no real e-mail)

**What the demo is:** a showcase of the storefront and administration with fictitious data. It is **not** a shop: no real order, no real payment, no real e-mail, no personal data of visitors beyond what they type into the demo.

1. **Hosting (to decide):** one small Linux or Windows host (or two services) running the ASP.NET Core 10 API (**one instance only**: process-local cache and limiter), the Angular build as static files, behind a TLS reverse proxy that sets forwarded headers (`ForwardedHeaders:KnownProxies` configured, otherwise client IP limits misbehave), persistent folder for product pictures (`Storage:Folder`) and SQL Server.
2. **SQL Server:** 2022 (Linux container or managed instance); a **least-privilege application login** (no `sa`), a separate migration login, a dedicated database `ECommerce_Demo`, automatic backups (the demo is rebuildable, so a nightly snapshot is enough), `Max Pool Size` set (the closure run used 100 with about 61 active at 60 users). Apply the `OrderListIndexes` migration before data is loaded (it rebuilds four indexes under a schema lock; harmless on an empty table).
3. **Data:** `tools/demo-catalog/` (150 products, fictitious) and a nightly **reset job** that restores the seeded state (drop and recreate from migration plus seed; never the development database `ECommerce_Dev`). No data from `ECommerce_Dev` is copied.
4. **Demo administrator access policy:** a read-mostly demo administrator is the main risk of a public demo. Recommended: publish a documented demo account **only** if (a) the nightly reset exists, (b) the account cannot change e-mail, password or roles, cannot delete the last administrator, cannot upload files outside the picture rules, and (c) every visitor action is rate limited. Otherwise show the administration only through screenshots and a short recording. Never publish a real administrator credential; the credential of a demo account is a placeholder, rotated at each reset, shown on the demo's login page. **Owner decides the policy before Gate 5 starts.**
5. **Simulated payment:** the sandbox simulator is development-only and refuses to start in Production by design. The demo needs an explicit, separately named `Demo` mode that (a) offers cash on delivery and a clearly labelled "simulated payment" that never leaves the process, (b) shows a persistent "demo, no real charge" banner at checkout and on the order page, (c) accepts **no** card number field (nothing that resembles card entry). This is a small code change and a new configuration key, therefore a **separate owner-approved step** with its own tests; it is not part of the closed audit.
6. **E-mail:** the outbox writes to a no-send sink in demo mode (the development `.eml` writer is not exposed to visitors); order and reset e-mails are not delivered; the UI says so ("this demo sends no e-mail"). No SMTP credentials exist on the host. Registration in the demo uses no verification e-mail path that a visitor must complete, or it auto-verifies; to be decided with 5.5.
7. **Public demo security restrictions:** TLS only with HSTS; secrets from the host's secret store, none in the repository or the image; rate limits at normal (not the measurement-relaxed) values; account creation limited per address and per hour; uploads disabled or restricted for non-admin roles (already) and for the demo admin; request size limits; `ASPNETCORE_ENVIRONMENT=Production` (the `Development` profile used for the measurements must never be exposed); no `Swagger` or gallery in the public build; CSP and security headers verified (`securityheaders` style check); logs without personal data and with a retention limit; a visible link to the repository and to the limits page; a kill switch (stop the process) documented.
8. **Measurements on the real host** before announcing: mobile LCP and TBT (targets 2.5 s and 200 ms; known to miss, record the real numbers), sign-in p95, dashboard under concurrency, a 30-minute soak with handle and pool sampling.
9. **Browsers:** WebKit and Firefox suites over **trusted HTTPS** on the demo host (the item that was ENVIRONMENT_LIMITED); manual check on one real phone.

**Stop before this gate: explicit owner approval of the host, the demo-administrator policy and the demo-mode code change.**

## What would still make the demo NOT acceptable

Any of: a real e-mail provider key present, a real payment key present, `ECommerce_Dev` data present, a persistent shared administrator password, `Development` environment exposed, more than one API instance without a shared limiter and cache, no reset job.

## Suggested order and effort

Gate 1 (about 1-2 h, mostly the owner's decisions), Gate 2 (half a day), Gate 3 (half a day), Gate 4 (30 min), Gate 5 (1-2 days including the demo-mode code change and the real-host measurements). Gates 1-4 can finish before any hosting decision.
