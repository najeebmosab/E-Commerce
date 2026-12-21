# GitHub publication and Live Demo readiness plan (prepared, NOT executed)

Status 2026-12-21 (Round 6; D5 and D6 preparation approved on the same day, DEC-109; the executable plan is [PHASE_06_EXECUTION_PLAN.md](PHASE_06_EXECUTION_PLAN.md) and supersedes this inventory where they differ). Nothing here was done: no remote exists, nothing was pushed, published or deployed. Each step below needs the owner's go-ahead. Facts are from the repository on `main`; "to check" means not verified in this round.

## 1. Repository structure and cleanliness
* Tracked top level: `backend/`, `frontend/`, `e2e/`, `docs/`, `tools/`, `README.md`, `LICENSE` (MIT, DEC-094), `THIRD_PARTY_NOTICES.md`, `KNOWN_ISSUES.md`, `PROJECT_STATUS.md`, `NEXT_TASKS.md`, `DECISIONS.md`, `test.ps1`.
* Decide whether `PROJECT_STATUS.md`, `NEXT_TASKS.md`, `DECISIONS.md` and the long stage reports stay at the root of a public repository (they are valuable engineering evidence but are a lot of noise for a first-time visitor). Suggested: keep `docs/`, move the three working files under `docs/project/`.
* `.mcp.json` and `.claude/` are local tooling (`.mcp.json` untracked and ignored, DEC-094); confirm `.claude/` is ignored. `.playwright-output/` should be ignored (to check).
* Large raw evidence under `docs/performance/raw/` (JSON): check total size; consider keeping summaries and moving bulk to a release asset.
* The experiment branch `exp/ssr-prerender` and `perf/performance-audit` must not be pushed unless the owner wants them public.

## 2. README quality (218 lines today)
Has: what it does, technology, architecture in short, requirements, setup, secrets keys, first administrator, run, build and test, security notes, known limitations, deployment prerequisites, troubleshooting, layout, docs, licence. To add: a screenshot row at the top (five exist in `docs/screenshots/`), a one-paragraph "measured on a laptop, not production" performance summary linking `PERFORMANCE_AUDIT.md`, a "status and limits" box (PF-002, PF-003, PF-005, Firefox/WebKit notes), the Node (`^22.12 || ^24`) and .NET 10 requirements, SQL Server edition requirement.

## 3. Installation
Verify on a clean machine or container (not done): `dotnet restore`, create the database with `dotnet ef database update`, `seed-reference`, `seed-admin` with secrets from user secrets, `npm ci`, `npm start`. Record the exact commands and the time it took.

## 4. Architecture documentation
Present under `docs/architecture/` and `docs/database/`. Add one diagram of request flow and the order, stock, coupon, payment and outbox lock order (DEC-080) and the at-least-once e-mail guarantee (DEC-106).

## 5. Screenshots
Five exist. Add: mobile product list, admin order list, Arabic RTL page. Generate from the seeded demo catalog, never from a database with real data.

## 6. Performance evidence
Link `docs/performance/PERFORMANCE_AUDIT.md` and the charts. State clearly: single laptop, synthetic data, closed-loop and open-loop runs, not production capacity.

## 7. Licence and third-party notices
MIT is in place. Regenerate `THIRD_PARTY_NOTICES.md` after the final `npm ci` and `dotnet list package` (to check that it covers the five overridden packages at their pinned versions).

## 8. Secret scanning
Earlier full-history scan (104 commits) found no secret (DEC-094). Re-run on the final history with `gitleaks` or `trufflehog` (neither is installed here; install is an owner decision). Enable GitHub secret scanning, push protection and Dependabot alerts and security updates after the first push (DEC-101). Never commit the demo-administrator password; the performance helper writes its credentials only to a scratch file.

## 9. CI requirements (none exists: no `.github/`)
Minimum workflow: backend `dotnet build` and `dotnet test` (needs SQL Server; use the service container or LocalDB equivalent), frontend `npm ci`, `npm run lint`, `npm run build`, `npm test`, and `npm audit --audit-level=high`; the Playwright Chromium suite on a schedule (24 minutes locally). Pin Node 24 and .NET 10. Add the `npm ls` invalid-entry check from `docs/security/DEPENDENCY_OVERRIDES.md`.

## 10. Demo data
`tools/demo-catalog/` produces 150 products. A hosted demo needs: a seeded catalog, a read-only or resettable demo customer, no real payment (the sandbox simulator is development-only and refuses to start in Production), and a nightly reset.

## 11. Hosting requirements
One ASP.NET Core 10 process behind a TLS reverse proxy that sets forwarded headers (configure `ForwardedHeaders:KnownProxies`), static hosting for the Angular build (gzip or brotli), persistent storage for product pictures (`Storage:Folder`), SQL Server. Process-local caches and rate limiters mean **one instance** unless a shared limiter and cache are added (not built, by decision).

## 12. Database requirements
SQL Server 2019 or newer (to check the minimum), a login with least privilege (not `sa`), automatic backups, applying the `OrderListIndexes` migration in a maintenance window on a large table (it rebuilds four indexes under a schema lock).

## 13. Deployment blockers (public deployment: NOT READY)
1. Real e-mail provider and a delivery decision (the outbox is at least once; the development sender writes `.eml` files).
2. Real payment provider or removing electronic payment from the demo (the simulator is sandbox only).
3. Secrets management (signing key, gateway secret, connection string, admin bootstrap) outside the repository.
4. Measurements on the real host: TBT and LCP (mobile LCP 4.5 s against 2.5 s, PF-002, PF-003), sign-in p95 (PF-001), dashboard under concurrency (PF-005).
5. A distributed rate limiter and cache if more than one instance is wanted.
6. WebKit run over trusted HTTPS; real device, native Arabic and Hebrew review, and screen-reader checks (deferred, DEC-097).
7. The 120-minute endurance result is available on the final application revision (audit section 17; closure in section 18); a long-run handle trend is still INCONCLUSIVE.
8. SE-001 reassessment before deployment (`docs/security/DEPENDENCY_OVERRIDES.md`).

## 14. Owner decisions needed before the first push
Repository name, description and visibility; which docs stay at the root; whether to publish raw performance data; whether `exp/ssr-prerender` and `perf/performance-audit` are pushed; author identity in history (DEC-100: no rewrite); demo hosting yes or no.
