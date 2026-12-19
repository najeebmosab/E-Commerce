# Stage 09 Portfolio Readiness

Stage 09 is **implemented and awaiting owner review**; it is **not closed**. This document gives four separate verdicts. They are separate on purpose: a project can be finished as engineering work and still be unfit to put on the public internet.

| Decision | Verdict |
|---|---|
| 1. Implementation complete | **Complete, with documented unmet targets and deferred checks** |
| 2. Portfolio ready | **Yes** (to be shown, read and run locally) |
| 3. Public GitHub ready | **Yes, after three owner decisions** (below) |
| 4. Public deployment ready | **No.** Not claimed anywhere in the repository |

## 1. Implementation complete

The nine stages are built, tested and reviewed. Every journey J1 to J10 has automated coverage; every security item SEC-01 to SEC-23 has an automated result or a recorded manual one; the 33 reconciliation rules hold for every row the application wrote; the full .NET (463), frontend (247) and Chromium suites pass on the frozen revision (the Chromium result is in the test report). The stage fixed two real defects it found.

**What "complete" does not mean here:**
- Targets **not met**: PF-003 (LCP about 4.3 to 5.2 s against 2.5 s; owner-accepted limitation), PF-002 (blocking time on the home page and product list; needs a decision), PF-005 (dashboard summary at ten simultaneous requests; accepted since Stage 08).
- Checks **not possible here**: WebKit sessions and administration (needs a trusted certificate or real Safari), real devices, native review of Arabic and Hebrew, a real screen reader. All deferred by the owner and listed as DV-01, DV-02, DV-04 and DV-05.
- One Firefox timing test is flaky (cause unknown).

## 2. Portfolio ready: yes

A reviewer can see what it is in a minute (README and five screenshots), understand how it is built (architecture and decision records), run it (setup verified from a fresh clone), and trust the claims (every limitation is stated, including the ones that look bad). Tests, security notes and performance numbers are in the repository and reproducible. No credential is committed. The project says on its own pages that nothing is for sale.

## 3. Public GitHub ready: yes, after three owner decisions

Done: MIT licence; README written for strangers; known issues stated honestly; no secret anywhere in the 104-commit history (full scan, nothing to rewrite); no machine-specific file tracked (`.mcp.json` untracked and ignored); third-party notices kept; repository small (the largest file is under 1 MB; the history is loose objects, which Git packs when it is pushed); the only tracked mention of the owner's name outside the history is the licence line and the README.

Decisions for the owner before publishing (nothing was pushed):

1. **Author identity in the history.** All 104 commits carry the name and e-mail address from your Git configuration. Publishing the history publishes them. Options: publish as is; use a no-reply address for future commits only; or rewrite history (this needs your explicit approval and was not done).
2. **Repository visibility timing and name**, and whether to enable GitHub's own secret scanning and Dependabot (the latter will report SE-001 and the `semver` finding on day one; they are documented).
3. **Demo administrator policy.** The repository contains no administrator credential. If a hosted demo is ever wanted, decide how a visitor would get a view of administration (a read-only demo account, screenshots only, or an instruction to run it locally).

## 4. Public deployment ready: no

The application has not been run anywhere but the development laptop, with a sandbox payment gateway and a local `.eml` outbox. The following are **before-public-deployment** requirements; none is an implementation defect, and none was attempted:

| Area | Requirement |
|---|---|
| Hosting | Real host, HTTPS certificate, the real `Auth:PublicBaseUrl`, HSTS confirmed on the real host, backups, alerting, log retention |
| Database | Two logins (migrate, runtime without rights to alter schema or delete audit rows); run SEC-23 on the real server |
| Payment and mail | A real payment provider behind the existing signed-notification design, real mail delivery; the sandbox must stay off |
| Secrets | Real signing key and gateway secret by environment, rotated; administrator bootstrap decided and its password rotated |
| Dependencies | Reassess SE-001 and the `semver` finding against the releases then current |
| Performance | Re-measure PF-001, PF-002, PF-003 on the real host; decide PF-002; decide whether to introduce server-side rendering for LCP; re-measure PF-005 with real data |
| Browsers and devices | WebKit over trusted HTTPS or real Safari; one Android and one iPhone; native Arabic and Hebrew review; a screen-reader pass |
| Legal and content | Real terms, privacy text and store details (the store details are invented) |

## Owner decisions still open

1. Close Stage 09 after reading these reports (it stays open until then).
2. PF-002 (blocking time): accept as the same client-rendering limitation as PF-003, or investigate the regression since Stage 04.
3. The three publication decisions in section 3.
4. Whether a public deployment is wanted at all; if so, when SE-001 and the other requirements above are reassessed.
5. Whether to schedule server-side rendering as later work.
