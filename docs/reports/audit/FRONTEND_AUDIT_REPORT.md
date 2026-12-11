# Frontend Audit

2026-12-11, final code revision `7c10126`. Node 24.8.0, npm 11.2.0.

## Verdict: PASS (the development-tool advisory is judged in the security audit)

## Commands and Results

| Command (in `frontend/`) | Result |
|---|---|
| `npm ci` | OK; two deprecation notices (`glob`, `eslint` 9) |
| `npm run lint` | clean |
| `tsc --noEmit` for app and spec configurations (strict, strict templates) | clean |
| `prettier --check "src/**/*.{ts,html,scss}"` | clean |
| `npm test` | 63/63 in 10 files (59 before the audit) |
| `ng build --configuration development` | OK |
| `npm run build` | initial 394.33 kB raw, **97.27 kB transferred**; no budget warning |
| `npm audit --omit=dev` | 0 |
| `npm audit` | 18 (1 high, 17 moderate), see S-1 |

## Source Review

Standalone components, zoneless change detection with signals, functional interceptor and guards. No `any`, no console logging, no `innerHTML`. The access token stays in memory; web storage holds only the language and theme choices. One refresh runs at a time, across tabs too. Administration code is lazy: a customer's browser downloads none of it (verified in the network log).

Corrected: D-007 to D-012, D-004 to D-006.

No leak found: after 150 page changes the DOM node count stayed at 146 and the heap at 3.2 → 4.9 MB, still levelling.

## Technology and Licences

Angular 21.2.27 (CLI 21.2.33), TypeScript 5.9.3, Bootstrap 5.3.9, ng-bootstrap 20.0.0, Bootstrap Icons 1.13.2, ngx-translate 17.0.0, RxJS 7.8.2, Vitest 4.1.12, Playwright 1.66.0. Newer majors exist and were not taken. **PrimeNG: no trace** in manifests, lockfiles or source; no Angular Material, Tailwind or NgRx installed (the lockfile mentions Tailwind only as an optional peer of the Angular builder).

| Licence | Production packages | All packages | In the approved list |
|---|---|---|---|
| MIT / ISC / Apache-2.0 / BSD | 80 | 561 | yes |
| 0BSD (`tslib`) | 1 | 1 | **not named** |
| CC-BY-4.0 (`caniuse-lite`, build data, not shipped) | 1 | 1 | **no** |
| BlueOak-1.0.0 | 0 | 22 | **no** |
| MIT-0, CC0-1.0, Python-2.0, CC-BY-3.0 | 0 | 6 | **no** |

`e2e/`: 3 Apache-2.0, 2 MPL-2.0. Six fonts under the OFL, licence files shipped with them.

## Gaps

Coverage not measured. Chromium only.
