# Frontend dependency overrides (Round 6 review, 2026-12-21)

`frontend/package.json` pins five transitive packages through npm `overrides`. This page records why, what was verified, what was **not**, and when the overrides can go. "npm audit reports 0" is a statement about known advisories in the lockfile; it is not proof that the toolchain is secure or that every code path of the overridden tools still works.

## The five overrides

| Package (pinned) | Fixes (audit chain) | Parents ask for | Jump | Node engine of the pin |
|---|---|---|---|---|
| `semver` 7.8.6 | ReDoS on range parsing (`@angular/build`, `@angular/cli`, `@npmcli/*`, `node-gyp`, `make-dir`, `@typescript-eslint`, ...) | mostly `^7.x`; **`@babel/core` and `@babel/helper-compilation-targets` ask `^6.3.1`** | 6 to 7 for the two Babel packages only | `>=10` |
| `tar` 8.1.10 | 20+ advisories on hostile archives (`pacote`, `node-gyp`) | `pacote` `^7.4.3`, `node-gyp` `^7.5.4` | 7 to 8 | **`>=22`** |
| `css-what` 8.1.0 | selector parser exhaustion (`css-select`, `beasties`) | `^7.0.0` | 7 to 8 | `>=20.19.0` |
| `minimatch` 11.0.19 | pattern denial of service (`glob`, `ignore-walk`, `@tufjs/models`, `eslint` family) | `eslint`, `@eslint/*` ask **`^3.1.5`**; `@tufjs/models` and `ignore-walk` `^10`; `@typescript-eslint` `^11` | 3 to 11 for ESLint | `20 \|\| >=22` |
| `glob` 15.0.9 | pattern denial of service (`npm-packlist`, `cacache`, `@npmcli/package-json`) | `^13.0.0` | 13 to 15 | `20 \|\| >=22` |

Parents asking for an older major than the pin are where a break is possible (Babel with `semver` 6 to 7, ESLint with `minimatch` 3 to 11, `node-gyp` with `tar` 7 to 8, `pacote`/`cacache` with `glob` 13 to 15). `minimatch` changed its CommonJS export shape between 3 and 10, so a consumer that calls `require('minimatch')(...)` breaks only on the code path that does so.

## What was verified (Round 6, clean copy of `package.json` and `package-lock.json`, `npm ci`, Node 24.8, npm 11.2)

* **Lockfile reproducibility:** `npm ci` succeeded (581 packages, 41 s) and left `package-lock.json` byte-identical to the committed one.
* **Audit:** `npm audit` 0 findings. With the `overrides` block removed from the same files and a fresh install, `npm audit` returns **19 findings (18 moderate, 1 high)**: the same set as before Round 5 (raw `docs/performance/raw/r6-npm-audit-without-overrides.json`, `r5-npm-audit-before.json`, `r5-npm-audit-after.json`). So each override is still doing its job, and none is redundant today.
* **Production build** (`ng build`) 31 s, **lint** clean, **249 Angular unit tests** pass, in the clean install.
* **Browser regression:** the complete Chromium suite (400 passed, 15 skipped) ran at Round 5 with the overrides in place; the final Chromium run is recorded in the performance audit, section 17.
* `engines` of the project is `^22.12.0 || ^24.0.0`, which satisfies every pin (`tar` 8 needs 22 or newer). Node 20 is already excluded.

## What was NOT verified

* Code paths of the overridden tools that no project command runs: `npm pack`, `npm publish`, `ng add`, `ng update`, native add-on builds through `node-gyp`. These are exactly where `tar`, `glob` and `cacache` are used. A break would show as an error in those commands, not in the build.
* `semver` is in the production dependency graph of the lockfile (the Angular builder), but the shipped bundle was not analysed to prove it contains none of these packages. The earlier statement that the bundle holds "no npm package other than the declared dependencies" is therefore withdrawn: it contains the runtime dependencies and their own transitive packages.
* That the maintainers' newer releases are free of other, not yet published advisories.

## Maintenance implications

* The overrides are **global**: they also apply to any future package that depends on these names. A new dependency that needs the old major of one of them will silently get the new one.
* Every Angular or ESLint update must be installed with `npm ci && npm run build && npm run lint && npm test`, and `npm ls semver tar css-what minimatch glob` must show no `invalid` entry.
* Dependabot (planned for GitHub, DEC-101) can propose raising a pinned version; accept only with the same checks.

## When the overrides can be removed

Remove them, one at a time, when a normal update of `@angular/cli`, `@angular/build` and `angular-eslint` (same major, no jump to 22) brings a release whose own dependencies resolve to fixed versions. Test procedure: delete one entry, `npm install`, `npm audit`; if the advisory returns, restore it. Latest 21.x seen on 2026-12-21: `@angular/cli` 21.2.34 (installed 21.2.33); DEC-093 found same-major patches do not change the findings, so removal is not possible yet. Review again at the next Angular 21 minor and before any public deployment.

## Status

SE-001 is **mitigated by compatible overrides; the compatibility risk is accepted, not eliminated.** It is not "closed" in the sense of an upstream fix.

## Owner decision (D1, 2026-12-21, DEC-109)

The owner approved keeping the overrides **with** compatibility checks, CI verification and the maintenance requirements above. Required in CI (Phase 06 plan, gate 3): `npm ci`, `npm run build`, `npm run lint`, `npm test`, `npm audit --audit-level=high` (0 findings expected), and `npm ls semver tar css-what minimatch glob` with no `invalid` entry, on every pull request and on every dependency update. The overrides are reviewed again before any public deployment and at every Angular update. This is a mitigation with an accepted compatibility risk, not a permanent fix.
