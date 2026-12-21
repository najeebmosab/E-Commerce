# Phase 06, Gate 1: repository safety report (2026-12-21)

Status: **Gate 1 complete locally. Nothing pushed, published or deployed. No remote exists.**
Owner decision (DEC-110): Option A. The existing Git author name and e-mail stay as they are, the full history is preserved, no commit is rewritten.

Scope: HEAD `4f4ee8d` (+ this report's commit), all three local branches.

## 1. Gitleaks
- Tool: gitleaks 8.30.1 (official Windows release, SHA-256 checked against the published checksums file). Run from a scratch folder, not installed system-wide.
- **History:** `gitleaks git --log-opts="--all"`: 150 commits, about 11 MB, **no leaks found**.
- **Working directory:** `gitleaks dir .`: 3,489 hits, **none in a tracked file**. All are in git-ignored output: 3,486 in `bin/.../demo-repair/journal-ECommerce_Dev.json` (long ids, false positives), 2 in a local test mail sink (`e2e/.mail/`), 1 in the Angular dev-server self-signed certificate under `frontend/.angular/cache`.
- Limit: gitleaks matches known patterns and entropy. It does not prove there is no secret; the manual review below backs it up.

## 2. Manual review of tracked content
| Area | Result |
|---|---|
| `appsettings.json`, `appsettings.Development.json`, `launchSettings.json` | No keys, passwords or connection strings. Localhost URLs only. |
| JWT signing key | Never in the repository. Supplied by `Auth__SigningKey` from the environment (E2E uses `E2E_SIGNING_KEY`, perf script generates a random one). |
| Passwords / admin account | No default account or password committed (KNOWN_ISSUES). Test passwords are fixtures. The `Password=do-not-leak` string is a deliberate fake in a test. |
| Personal paths, machine names, private IPs | None in tracked files. |
| `.env*`, `*.pem`, `*.pfx`, `*.key`, `*.bak`, `*.mdf`, logs, `bin/`, `obj/`, `node_modules` | None tracked, none ever committed. |
| `.mcp.json` | Committed once (`acc380b`), later untracked and git-ignored. Content was a Playwright MCP launcher with an empty `env`: no secret. No action needed. |
| `.claude/`, `.playwright-output/` | Git-ignored, not tracked. |
| Largest tracked file | 1.7 MB (`docs/performance/raw/soak60-waits.json`). No generated binaries. |
| SQL files | Schema, test and perf scripts only, no data dumps with real people. |

## 3. Findings and recommendations
| # | Finding | Severity | Recommendation |
|---|---|---|---|
| F1 | All 150 commits carry the author's name and e-mail, and a `Claude-Session` link in the message trailer. | Info | Accepted by the owner (no rewrite). The session link points to a private conversation and is harmless to others; keep or drop it in future commits at the owner's choice. |
| F2 | No `SECURITY.md`, `CONTRIBUTING.md`, `.github/` (CI, Dependabot, issue templates). | Required before publish | Gates 2 and 3. |
| F3 | `perf/performance-audit` (3 commits) and `exp/ssr-prerender` (1 commit) are not merged into `main`; the experiment lives in a second worktree outside the repo (`C:/Dev/e-ecommerc-ssr-exp`). | Decision | Push `main` only, or `main` plus `exp/ssr-prerender` (D2: preserve, not merge). The perf WIP snapshot is optional. Decide at Gate 4. |
| F4 | `docs/` is large and noisy for a first-time visitor: `docs/reports` 570 files, `docs/design` 403 files, about 560 screenshots. Repository is about 99 MB on disk (.git), well within GitHub limits. | Low | Keep. Gate 2 README should index the few documents a visitor needs and mark the stage reports as history. |
| F5 | `docs/design/final` contains a static prototype with a demo sign-in at `admin@tessel.example` ("any password of 8 characters"). | Low | It is a design prototype, not the app, and uses a reserved example domain. Label it as a prototype in the Gate 2 README. |
| F6 | Root contains `test.ps1`, `KNOWN_ISSUES.md`, `DECISIONS.md`, `NEXT_TASKS.md`, `PROJECT_STATUS.md`. | Low | Acceptable. Optionally move internal status files under `docs/` in Gate 2. |
| F7 | LICENSE (MIT, 2026 Mosab Najeeb) and THIRD_PARTY_NOTICES present. | OK | Re-verify notices against the lockfile in Gate 2. |

## 4. Verdict
No secret or sensitive data found in tracked files or in history. **No blocker for Gate 2.** Publishing still needs: CI and security files (Gate 2/3), the branch decision (F3), and the owner's explicit approval for Gate 4.

CI follow-up for Gate 3: add a `gitleaks` step (action or pinned binary) so new commits are scanned too.
