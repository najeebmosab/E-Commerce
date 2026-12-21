# Security Exception Register

A known vulnerability that the owner has decided to live with for a limited time. An entry here means **not fixed upstream**; SE-001 is mitigated locally (see its row), which is not the same as a permanent remediation.

| ID | Subject | Severity | State | Expires |
|---|---|---|---|---|
| SE-001 | `tar` advisories in development tooling | High | **Mitigated 2026-12-21** by compatible `overrides` (Round 5, section 16.6); compatibility risk accepted by the owner on 2026-12-21 (D1, DEC-109), not eliminated, **not a permanent remediation** ([DEPENDENCY_OVERRIDES.md](DEPENDENCY_OVERRIDES.md)); the overrides stay, with CI verification (`npm audit --audit-level=high`, `npm ls` without `invalid`), until a normal Angular tooling update resolves to fixed versions | Before any public deployment: re-run `npm audit` |

## SE-001 `tar` in the Angular CLI

| | |
|---|---|
| Status | **Mitigated in Round 5 (2026-12-21), reviewed in Round 6: `npm audit` reports 0 findings after `overrides` for `tar`, `semver`, `css-what`, `minimatch`, `glob` (`docs/performance/raw/r5-npm-audit-*.json`). Tooling-only; overrides use major versions the tool authors did not release together, so keep an eye on the next Angular update** |
| Approved | 2026-12-11, DEC-055 (gate G16) |
| Exception owner | The project owner |
| Package | `tar` 7.5.24, in `frontend/package-lock.json`, development only |
| Dependency chain | `@angular/cli@21.2.33` → `pacote@21.5.1` → `tar`; and `pacote` → `@npmcli/run-script@10.0.4` → `node-gyp@12.4.0` → `tar` |
| Severity | High. 22 advisories: 21 high, 1 moderate (listed below) |
| What can happen | A crafted archive writes or links files outside its folder, forges entry names, or exhausts memory or the process |
| What an attacker needs | To get a malicious archive unpacked by this copy of `tar`: a hostile or compromised package fetched by `ng add` or `ng update`, or hostile headers fetched by `node-gyp` |
| Development and build exposure | The developer's machine, with the developer's rights, when those commands run. `ng serve`, `ng build` and `ng test` do not unpack archives. `npm ci` uses npm's own copy, which this entry does not cover |
| Production exposure | None. `tar` is not in the browser bundle (checked) or in the .NET server. Stage 09 note: `npm audit --omit=dev` now reports 1 moderate finding (`semver` 7.7.4, GHSA-rfgr-cjwv-66j6, a ReDoS in range parsing) reached through `@angular/localize` → `@angular/compiler-cli`, a build-time compiler; it is not in the bundle (checked in `dist`). It is not a new `tar` finding and is handled under this entry |
| Available fix | None compatible. Every `tar` 7 release is affected; fixes are in 8.x only. The newest `@angular/cli` 21 (21.2.33, installed), `pacote` 21 (21.5.3) and `node-gyp` 12 (12.4.0) still require `tar` 7. Forcing 8 through `overrides` is unsupported by those packages; `npm audit fix --force` would change Angular's major version |

### Compensating controls

1. Install only with `npm ci` from the committed lock file. Verified on 2026-12-11: all 701 entries of both lock files come from `registry.npmjs.org` and carry an integrity hash.
2. Do not run `ng add` or `ng update` except for official, reviewed packages at an exact version; review the lock-file diff before committing.
3. Never use these tools to unpack an archive from an untrusted source.
4. Add no native module that would make `node-gyp` download and compile.

These reduce the likelihood; they do not remove the vulnerability.

### Review and expiry

- Reviewed at **every implementation-stage closure**, whenever Angular dependencies change, and before any deployment.
- **Expires before public deployment.** No public deployment while it is open, unless the owner approves a newly assessed release decision.
- At each review: `npm audit` in `frontend/`, check for a compatible release, and add a line below.

| Date | At | Result |
|---|---|---|
| 2026-12-11 | Stage 01 and 02 closure | Still present; no compatible fix. 18 audit findings: this high one and 17 moderate in the same build-tool chains. No other high or critical |
| 2026-12-11 | Stage 03 verification | **Still present; not resolved.** `tar` 7.5.24; newest `@angular/cli` 21 is still 21.2.33, and `pacote` 21.5.3 and `node-gyp` 12.4.0 still require `tar` 7. 18 audit findings (1 high, 17 moderate); `npm audit --omit=dev`, `e2e/` and the .NET packages: 0. No dependency changed in Stage 03 |
| 2026-12-12 | Stage 03 final corrections | **Still present; not resolved.** `tar` 7.5.24. Newest `tar` 7 is 7.5.24, `pacote` 21.5.3 still requires `tar` ^7.4.3, `node-gyp` 12.4.0 requires ^7.5.4, and `@angular/cli` 21 is still 21.2.33. 18 audit findings (1 high, 17 moderate); `npm audit --omit=dev` 0. No dependency changed |
| 2026-12-12 | Stage 03 final verification, closure prepared | **Still present; not resolved.** 18 audit findings (1 high, 17 moderate); `npm audit --omit=dev` 0; no vulnerable .NET package |
| 2026-12-12 | **Stage 03 closed** (DEC-063) | **Still open; not fixed.** The verification audit of the same day applies. Next review: Stage 04 |
| 2026-12-14 | **Stage 04 closed** (DEC-072) | **Still open; not fixed.** Next review: Stage 05 |
| 2026-12-14 | Stage 04 corrections | **Still open; not fixed.** 18 audit findings (1 high, 17 moderate); `npm audit --omit=dev` 0; .NET: none. No dependency changed |
| 2026-12-14 | Stage 05 verification | **Still open; not fixed.** 18 audit findings (1 high, 17 moderate); `npm audit --omit=dev`, `e2e/` and .NET: 0. No dependency changed |
| 2026-12-14 | **Stage 05 closed** (DEC-074) | **Still open; not fixed.** `tar` 7.5.24, `@angular/cli` 21.2.33: no newer release. 18 audit findings (1 high, 17 moderate); `e2e/` and .NET: 0. Next review: Stage 06 |
| 2026-12-14 | Stage 06 verification | **Still open; not fixed.** 18 audit findings (1 high, 17 moderate); `npm audit --omit=dev`, `e2e/` and .NET: 0. No dependency changed |
| 2026-12-14 | **Stage 06 closed** (DEC-076) | **Still open; not fixed.** No review line was written at closure; recorded retrospectively in Stage 09 from the Stage 06 verification above (18 findings: 1 high, 17 moderate; `npm audit --omit=dev` 0) |
| 2026-12-18 | **Stage 07 closed** (DEC-084) | **Still open; not fixed.** No review line was written at closure; added in Stage 09. Frontend dependencies were not changed by Stage 07 or 08 (no new package) |
| 2026-12-19 | **Stage 08 closed** (DEC-090) | **Still open; not fixed.** No review line was written at closure; added in Stage 09. No new package in Stage 08 (no chart library) |
| 2026-12-12 | Stage 04 verification | **Still open; not fixed.** `tar` 7.5.24. 18 audit findings (1 high, 17 moderate), unchanged by the added packages; `npm audit --omit=dev` 0; `e2e/` and .NET: 0 |
| 2026-12-19 | **Stage 09 review** (owner decision: accepted for portfolio implementation closure; do not upgrade to Angular 22) | **Still open; not fixed.** `tar` 7.5.24 via `@angular/cli` 21.2.33 → `pacote` 21.5.1 and via `node-gyp` 12.4.0. Full audit: 19 findings (1 high, 18 moderate); the new one is `semver` 7.7.4 (moderate, build-time compiler chain; it is also the only finding `npm audit --omit=dev` reports). `e2e/` and .NET: 0. Same-major patches exist (Angular 21.2.28, CLI 21.2.34) but still depend on `pacote` 21.5.x / `tar` 7, so they change nothing here; not applied. Angular 22 would still reach `tar` 7 and needs Node 24.15 or newer; not taken. Next review: before any public deployment, and on 2027-03-19 otherwise |

### Advisories

GHSA-25mm-r35j-6hgm, GHSA-343g-5v7x-x325, GHSA-3wwj-8j6r-q339, GHSA-4pf9-5fpx-xmr6, GHSA-5qxq-cgm8-6j7r, GHSA-6wwr-g865-f46r, GHSA-72fp-85cc-g945, GHSA-7c32-79xj-j3jp, GHSA-98v3-7xjr-fg83, GHSA-9239-v992-p74f, GHSA-9hmx-4f52-v64x, GHSA-ffhw-4r4q-5cwv, GHSA-gvrf-jx37-rjv5, GHSA-hqgx-p3r3-2cfg, GHSA-jmj2-9c5q-vw73, GHSA-mhqm-9wj8-w7r4, GHSA-mpg7-vg3p-wc3m, GHSA-qv2w-fc3h-pm27, GHSA-rgjp-p5j7-w36x, GHSA-wpwg-r92p-fjjh, GHSA-xm6h-2993-3ch9 (high); GHSA-p96f-8xj2-g85p (moderate).
