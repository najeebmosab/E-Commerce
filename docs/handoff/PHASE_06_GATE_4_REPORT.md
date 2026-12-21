# Phase 06, Gate 4: official GitHub publication (2026-12-21)

Status: **Gate 4 complete.** The repository is public: https://github.com/najeebmosab/E-Commerce (MIT, default branch `main`). Gate 5 (live demo) has **not** been started; nothing was deployed or bought.

## 1. What was published

- Account `najeebmosab`; repository `E-Commerce`, public, created empty (no README, licence or `.gitignore` added by GitHub).
- Only `main` was pushed (plain `git push`, no force, no mirror, no `--all`). `perf/performance-audit` and `exp/ssr-prerender` stay local. History and the single author identity are unchanged (DEC-110, DEC-111).
- Description and the twelve approved topics are set. Checkpoint pushed: `2ed0f87`.
- Pre-publication check: clean working tree; Gitleaks 8.30.1 (checksum verified) over all 153 commits: **no leaks**; the tracked `appsettings.Development.json` holds only local URLs; no remote existed beforehand.
- GitHub Dependabot created its own `dependabot/*` branches and eight pull requests in the repository. These are bot branches, not published by us.

## 2. GitHub Actions: real results

| Workflow | Result |
|---|---|
| CI, backend | Release build 0 warnings, 0 errors; **45/45 unit and 457/457 integration tests on Linux** (SQL Server 2022 container), migrations check |
| CI, frontend | `npm ci`, override check, `npm audit --audit-level=high` (**0 vulnerabilities**), lint, **249/249 tests (40 files)**, production build |
| Security (Gitleaks, full history) | **No leaks** |
| End-to-end (Chromium), manual | **363/363 passed, twice in a row** on `e1569ab` (about 12-14 minutes on the runner, not the 25-40 estimated) |
| Optional WebKit smoke | **60/60** on Linux |
| Optional Firefox smoke | **57/60**, informational (see 4) |

The first push passed CI and Security without changes. The first Chromium run was not green; the findings are in section 3. The CI and Security results of the final documentation merge are shown by the pull request's checks (see the repository's Actions tab).

## 3. Problems found by the first real runs, and what was done

| # | Finding | Cause | Fix |
|---|---|---|---|
| 1 | `e2e.yml` and `browsers.yml` were not listed by GitHub (manual-only triggers) | GitHub did not register them from the first push | A one-line comment in both files, pushed (`7c6f9b0`) |
| 2 | Integration test `Checkouts_over_two_variants_with_a_limited_coupon...` failed once (seen on a Dependabot PR) | Test race: 14 buyers for 5 coupon uses; a buyer whose **quote** came after the last use got the correct `422 coupon_invalid` and the helper asserted `OK` | New helper `OrderContestingCouponAsync` accepts that one refusal at the quote step; every other assertion (no oversell, redeemed = created, consistency) is unchanged. Not an application defect |
| 3 | 6 Chromium accessibility checks reported `color-contrast` while a modal was opening | axe measured the colours during the fade-in on a slower runner | `violations()` waits for finite animations to end first; same rules, same page, settled state. After the fix none of these appeared in two runs |
| 4 | Firefox and WebKit smoke: the guest-cart persistence test could not start | It opens its own Chromium context, but the workflow installed only the browser under test | `browsers.yml` installs Chromium too |
| 5 | `reflow.spec.ts` "administration fits 320px at 200% text" failed once (3 languages), 9 px sideways overflow | **Not reproduced**: it passed in the next two full runs on the same code. A diagnostic was added (the failure message now names the overflowing elements) | No application change. Treat as an intermittent finding; see section 5 |
| 6 | One Hebrew catalog check failed on Angular dev-mode warning `NG0913` | The development server's hint that a lazy table thumbnail was the largest paint; timing dependent, absent from production builds | The console check ignores exactly `NG0913`; all other warnings and errors still fail the test |

No business logic was changed. No test was skipped, and no security control or assertion was relaxed except the two narrow, documented items 2 and 6.

## 4. Browser smoke results (informational)

WebKit passes 60/60 on Linux (earlier local result: 44/60, environment-limited). Firefox 57/60: the failures are `console error: downloadable font: download failed ... status=2152398850` (Firefox aborts a font download when the page changes while it loads). They are console noise caught by the strict console check, not an observed functional failure. Left as is, so the check stays strict.

## 5. Repository security settings (verified through the API)

| Setting | State |
|---|---|
| Dependabot alerts | Enabled; 0 open alerts |
| Dependabot security updates | Enabled |
| Dependabot version updates (`dependabot.yml`) | Working; opened 8 pull requests (see 6) |
| Secret scanning | Enabled; 0 alerts |
| Push protection | Enabled |
| Private vulnerability reporting | Enabled |
| Default workflow token | **read** only; workflows cannot approve pull requests |
| Workflows from outside contributors | **Approval required for all** |
| Branch protection on `main` | Pull request required (0 approvals, because there is one maintainer); required checks: `Backend (...)`, `Frontend (...)`, `Gitleaks (full history)`; branch must be up to date; linear history; no force push; no deletion; conversations resolved; applies to administrators |

Not available or not used: code scanning (CodeQL) was not requested and is not enabled. Required approvals are 0 because a sole maintainer cannot approve their own pull request.

## 6. Dependabot pull requests (decision for the owner)

Eight pull requests were opened at once. CI classified them: #1 (Playwright patch), #5 (ngx-translate), #4 (eslint 10) and #8 (backend) pass; #2 (Angular group), #7 (ng-bootstrap 21) fail the frontend job; #6 (EF group) and #3 (frontend minor group) failed the backend job at least once (#3 was the flaky test of finding 2, fixed since; a rebase will re-run it). **None was merged** (framework upgrades are outside Gate 4). They are the CI doing its job and should be reviewed one by one.

## 7. Public page inspection

README: renders; all 22 images load; the CI and Security badges point at the real workflows and show real status. All 1,085 relative links in the Markdown files resolve case-sensitively. Mermaid diagrams render on GitHub (checked on `docs/architecture/DIAGRAMS.md`: rendered frames, no errors). Licence MIT is detected; the repository is public. Claims are unchanged: portfolio demonstration, **not production-ready**, never deployed.

## 8. Issues and honest limitations

1. **Six of the commits made in this gate carry a `Claude-Session:` trailer**, which DEC-111 said to stop adding. Removing it needs a history rewrite and a force push of `main`, which was not done (destructive, not approved). Owner decision: leave as is (recommended, harmless) or approve a rewrite of those six commits.
2. The reflow overflow (finding 5) is unexplained; it may return as an intermittent CI failure of the Chromium workflow. Re-run the workflow; if it recurs, the new diagnostic names the element.
3. The Chromium E2E workflow is not required on every push (weekly, tags, manual), so branch protection cannot require it.
4. Firefox smoke is not fully green (section 4).
5. The code-owner review is not enforced (one maintainer).
6. `git` on this machine refused the repository ("dubious ownership"); commands were run with a per-command exception, no global setting was changed. `gh` was installed with winget and logged in by the owner; the push needed `http.postBuffer` and HTTP/1.1 once (a 401 on the first large push).

## 9. Gate 5 (live demo) requirements

Unchanged from [PHASE_06_EXECUTION_PLAN.md](PHASE_06_EXECUTION_PLAN.md): owner approval of the host, the demo-administrator policy and the demo-mode code change (the simulator refuses to start in Production by design); a least-privilege SQL login; a nightly reset; no real e-mail or payment keys; measurements on the real host.

## 10. Closure

Gate 4 is **closed** when the pull request that adds this report is merged with the three required checks passing.