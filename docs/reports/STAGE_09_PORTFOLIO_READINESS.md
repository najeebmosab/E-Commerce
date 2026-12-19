# Stage 09 Portfolio Readiness

Stage 09 is **CLOSED (2026-12-19, DEC-103)**; see the [closure report](STAGE_09_CLOSURE_REPORT.md). This document gives four separate verdicts. They are separate on purpose: a project can be finished as engineering work and still be unfit to put on the public internet.

| Decision | Verdict |
|---|---|
| 1. Implementation complete | **Complete, with documented unmet targets and deferred checks** |
| 2. Portfolio ready | **Yes** (to be shown, read and run locally) |
| 3. Public GitHub ready | **Yes** (the three owner decisions were taken; below) |
| 4. Public deployment ready | **No.** Not claimed anywhere in the repository |

## 1. Implementation complete

The nine stages are built, tested and reviewed. Every journey J1 to J10 has automated coverage; every security item SEC-01 to SEC-23 has an automated result or a recorded manual one; the 33 reconciliation rules hold for every row the application wrote; the full .NET (463), frontend (247) and Chromium (399 passed, 15 opt-in skipped) suites pass on the frozen revision. The stage fixed two real defects it found.

**What "complete" does not mean here:**
- Targets **not met**: PF-003 (LCP about 4.3 to 5.2 s against 2.5 s; owner-accepted limitation), PF-002 (blocking time on the home page and product list; investigated and accepted as a portfolio limitation, see the performance report), PF-005 (dashboard summary at ten simultaneous requests; accepted since Stage 08).
- Checks **not possible here**: WebKit sessions and administration over a trusted certificate (needs a trusted certificate or real Safari; over the local HTTPS development server 44 of 60 smoke tests pass and the rest is the test environment), real devices, native review of Arabic and Hebrew, a real screen reader. All deferred by the owner and listed as DV-01, DV-02, DV-04 and DV-05.
- One Firefox test is intermittent (T9-01): in failing runs its requests never reach the API; a browser-to-development-proxy issue, not an application fault; the cause inside Firefox or the proxy is not isolated.

## 2. Portfolio ready: yes

A reviewer can see what it is in a minute (README and five screenshots), understand how it is built (architecture and decision records), run it (setup verified from a fresh clone), and trust the claims (every limitation is stated, including the ones that look bad). Tests, security notes and performance numbers are in the repository and reproducible. No credential is committed. The project says on its own pages that nothing is for sale.

## 3. Public GitHub ready: yes

Done: MIT licence; README written for strangers; known issues stated honestly; no secret anywhere in the 104-commit history (full scan, nothing to rewrite); no machine-specific file tracked (`.mcp.json` untracked and ignored); third-party notices kept; repository small (the largest file is under 1 MB; the history is loose objects, which Git packs when it is pushed); the only tracked mention of the owner's name outside the history is the licence line and the README. Nothing was pushed.

Owner decisions taken in the closure round (2026-12-19), recorded as DEC-100 and DEC-101:

1. **Author identity: no history rewrite.** The 104 existing commits keep the author name and e-mail address they have; publishing the history publishes them. For **future** commits and public GitHub work the owner may use a GitHub no-reply address (GitHub, Settings, Emails, "Keep my email addresses private"; it looks like `<number>+<username>@users.noreply.github.com`, then `git config user.email` for this repository). Existing author metadata is changed only if the owner later asks for a privacy rewrite explicitly.
2. **Repository settings to switch on after the first push** (recommended defaults; nothing can be set before a repository exists): **secret scanning ON** (push protection too, if offered), **Dependabot alerts ON**, **Dependabot security updates ON**. Repository name and description are left for the final GitHub review. Dependabot will report the same findings that are already documented (SE-001 `tar` through the Angular tooling, the `semver` finding D9-03): dismiss each with the reason "no fix available for this major version" and a link to `docs/security/SECURITY_EXCEPTIONS.md`, rather than leaving them unexplained.
3. **No demo-administrator password is committed** and none ever should be; **no hosted demo is required** for implementation closure. The README explains the secure bootstrap (`seed-admin` with a password supplied through the environment, removed afterwards) without any credential.

Checklist for the day of publication: confirm `git status` is clean; confirm `git ls-files` lists no `.env`, `*.pem`, `*.key`, `.mcp.json`; set the identity for new commits; create the repository; push; switch on the three settings above; read the first Dependabot alerts against `SECURITY_EXCEPTIONS.md`.

## 4. Public deployment ready: no

The application has not been run anywhere but the development laptop, with a sandbox payment gateway and a local `.eml` outbox. The following are **before-public-deployment** requirements; none is an implementation defect, and none was attempted:

| Area | Requirement |
|---|---|
| Hosting | Real host, HTTPS certificate, the real `Auth:PublicBaseUrl`, HSTS confirmed on the real host, backups, alerting, log retention |
| Database | Two logins (migrate, runtime without rights to alter schema or delete audit rows); run SEC-23 on the real server |
| Payment and mail | A real payment provider behind the existing signed-notification design, real mail delivery; the sandbox must stay off |
| Secrets | Real signing key and gateway secret by environment, rotated; administrator bootstrap decided and its password rotated |
| Dependencies | Reassess SE-001 and the `semver` finding against the releases then current |
| Performance | Re-measure PF-001, PF-002, PF-003 on the real host (PF-002 and PF-003 are accepted portfolio limitations); decide whether to introduce server-side rendering for LCP; re-measure PF-005 with real data |
| Browsers and devices | WebKit over trusted HTTPS or real Safari; one Android and one iPhone; native Arabic and Hebrew review; a screen-reader pass |
| Legal and content | Real terms, privacy text and store details (the store details are invented) |

## Owner decisions still open

1. Close Stage 09 after reading these reports (it stays open until then).
2. PF-002 (blocking time): investigated, documented as an accepted portfolio limitation (nothing further is needed for closure; confirm).
3. The publication decisions of section 3 are taken (no rewrite; no-reply address allowed for future commits; settings defaults recorded); only the repository name and description remain for the final GitHub review.
4. Whether a public deployment is wanted at all; if so, when SE-001 and the other requirements above are reassessed.
5. Whether to schedule server-side rendering as later work.
