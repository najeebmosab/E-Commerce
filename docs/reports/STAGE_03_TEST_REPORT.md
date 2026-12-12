# Stage 03 Test Report

Date: 2026-12-11. **Source revision tested: `7aba776`.** Every result in the first table was produced from that revision; the commits after it change only documents.

Development laptop: Windows 11, i5-8250U, 8 GB. One heavy task at a time, one browser worker.

## Final results

| Check | Command | Result |
|---|---|---|
| Backend restore, locked | `dotnet restore ECommerce.sln --locked-mode` | Passed |
| Backend build | `dotnet build ECommerce.sln` | 0 warnings, 0 errors |
| Backend tests | `dotnet test --solution ECommerce.sln` | **142 / 142** |
| TypeScript | `tsc --noEmit` for the application and the tests | No errors |
| Formatting | `prettier --check` | Passed |
| Lint | `npm run lint` | Passed |
| Frontend unit tests | `npm test` | **151 / 151** in 20 files |
| Frontend development build | `ng build --configuration development` | Passed |
| Frontend production build | `npm run build` | Passed, no budget warning |
| Browser tests | `npx playwright test --grep-invert screenshot` | **224 / 224** (7.5 min) |
| Production build checks | `npx playwright test --config playwright.production.config.ts` | **4 / 4** |
| Screenshots | `npx playwright test screenshots-stage-03` | 16 / 16, 113 pictures. Taken at `9bf76ce`; the later change does not alter what is drawn |

Skipped tests: none.

## Browser tests by file

| File | Tests | Covers |
|---|---|---|
| `auth.spec.ts` | 21 | Registration, sign-in, sign-out, recovery, session, refresh, deactivation, roles, return addresses, several tabs |
| `auth-layout.spec.ts` | 57 | Account pages across sizes, languages and themes |
| `responsive.spec.ts` | 48 | Home at 8 widths × 3 languages × 2 themes; header and tab bar |
| `gallery.spec.ts` | 43 | Gallery at 8 widths × 3 languages with every key translated; forms; sheets, dialogs, confirmation, preferences, side panel, menu, toast, data list |
| `reflow.spec.ts` | 19 | Text at 200%, 320 px, right-to-left forms, focus never hidden behind fixed bars |
| `shells.spec.ts` | 17 | Both shells, progressive navigation per role, focus after navigation, "More", authorisation, automated accessibility of administration |
| `foundation.spec.ts` | 13 | Server connection, languages, direction, theme, dropdown, dialog, keyboard |
| `accessibility.spec.ts` | 6 | Automated scan of home, gallery and an open dialog, 3 languages × 2 themes |

## Changes to existing tests

No test was skipped or loosened.

| Change | Reason |
|---|---|
| Frontend: the temporary screen's 3 tests were removed with the screen | Server status is covered by the health service tests and a browser test; the dialog's name by the overlay tests; the language menu test was restored in its own file |
| Authentication unit tests expect `common.field.*` | The keys moved |
| Browser tests that used the temporary screen now use the home page or the gallery | Same checks |
| `ready()` waits for the page heading, not for the server status | The home page does not ask for it |
| The keyboard test waits for the menu to appear before pressing the arrow key | It failed once without the wait; then passed 10 of 10 with it |
| The overflow check ignores content inside a row that scrolls sideways on purpose, if the row itself fits | Filter chips |
| The 200% text test now also covers the gallery | It found three overflows, which were fixed |

## Accessibility

Target: WCAG 2.2 AA. **This is not a conformance claim.** Automated scans find only part of the possible problems.

| Checked | Result |
|---|---|
| axe (WCAG 2.0 and 2.1, A and AA rules): home, gallery, open dialog, administration and "More", 3 languages × 2 themes | No violations |
| axe on account pages (`auth-layout.spec.ts`) | No violations |
| Keyboard: skip link, visible focus, menus, dialogs keep and return focus, focus moves to the heading after navigation | Passed |
| Text at 200%, 320 px, no sideways scrolling | Passed |
| Header touch targets at least 44 px | Passed |
| Screen reader | **Not done** (DV-02) |
| Real devices, browsers other than Chromium | **Not done** (DV-04, DV-05) |

## Localisation

English, Arabic and Hebrew have the same keys and placeholders in every file, checked by a unit test. No untranslated key appears in the gallery in any language. Direction, mirrored layout, mirrored arrows, left-to-right e-mail and number fields, and prices in ILS are checked in the browser.

**Needs native review (DV-01):** every Arabic and Hebrew text added in this stage: `common.ui.*`, `common.preferences`, `common.theme.*`, `common.field.optional`, `common.field.summary`, `admin.nav.*`, `admin.viewStore`, `storefront.home.*`. The gallery's texts are development-only.

## Security

| Check | Result |
|---|---|
| New or changed dependencies | None; lock files unchanged |
| `npm audit` (frontend) | 18: 1 high (`tar`, [SE-001](../security/SECURITY_EXCEPTIONS.md), **not fixed**), 17 moderate; all in build tools |
| `npm audit --omit=dev`; `e2e/` | 0 |
| .NET packages, with transitive | 0 vulnerable |
| PrimeNG and other excluded libraries | Absent |
| `innerHTML`, `bypassSecurityTrust`, `eval` in application code | None |
| Secrets in the stage's changes | None found |
| NativeInterop kept out of the build | Unchanged |
| Server error text shown to visitors | Never: toasts use our own text and the trace number (unit tested) |
| Production pages under the real content security policy | No violation |
| Gallery in production | Absent |

## Performance

[Before and after](PERFORMANCE_FINDINGS.md#stage-03-2026-12-11-before-and-after). Blocking time within 300 ms on every page measured; largest paint on sign-in and register 0.2 to 0.3 s later. Sign-in server time (PF-001) was not measured again: the backend did not change.

## Quality gates

| Gate | Subject | Result | Justification |
|---|---|---|---|
| G01 | Isolation | PASS | Work stayed in the project; only the disposable test databases were rebuilt; `ECommerce_Dev` not touched |
| G02 | Scope | PASS | No business feature, API or migration; Stage 04 not started |
| G03 | Design fidelity | PASS | Side-by-side comparison; differences listed in the [visual report](STAGE_03_VISUAL_REPORT.md). Owner approval is separate and **pending** |
| G04 | Design tokens | PASS | 95 token values match the approved design |
| G05 | Bootstrap theme | PASS | Controls styled from tokens; seen in the gallery in both themes and directions |
| G06 | ng-bootstrap | PASS | Dialog, side panel and dropdown: keyboard, focus, Escape, position in both directions |
| G07 | Shared components | PASS | Unit tests and gallery |
| G08 | Storefront shell | PASS | `shells`, `responsive`, `reflow` |
| G09 | Administration shell | PASS | `shells`, `reflow`; guards unchanged |
| G10 | Progressive navigation | PASS | Every visible link opens a real page, for guest, customer and administrator |
| G11 | Languages | PASS | Key parity; native review deferred (DV-01) |
| G12 | Right-to-left and left-to-right | PASS | |
| G13 | Themes | PASS | |
| G14 | Responsive | PASS | Eight widths, phone landscape, 200% text; Chromium only |
| G15 | Accessibility | PASS | For the automated and keyboard checks above; not a WCAG conformance claim |
| G16 | Authentication regression | PASS | `auth` 21 and `auth-layout` 57 |
| G17 | Backend build and tests | PASS | 142 / 142 |
| G18 | Frontend build, lint, tests | PASS | 151 / 151 |
| G19 | Complete browser suite | PASS | 224 / 224 in one run |
| G20 | Screenshots | PASS | 113, of the running application |
| G21 | Performance | PASS | Measured before and after; no target that applies to these pages is missed in the browser. PF-001 (server) stays open from before |
| G22 | Security and dependencies | APPROVED EXCEPTION | SE-001 (DEC-055): the high `tar` advisory in development tooling is still open. Everything else clean |
| G23 | Gallery absent from production | PASS | Files and running build checked |
| G24 | No PrimeNG | PASS | |
| G25 | Documents and Git consistent | PASS | Reports and status updated; local commits only; no remote |

Still required for closure, outside these gates: **the owner's visual approval.**

## Final corrections, 2026-12-12

The results above are those of `7aba776` and are kept as history. After the owner's review the application was corrected and verified again at `4e516e8`: 142 backend, 163 frontend and 7 production-build tests, and 271 of 272 browser tests, none skipped. The failing test was corrected in `6858b23`; a complete run of that revision was stopped for lack of memory and is outstanding. [Report](STAGE_03_FINAL_CORRECTIONS_REPORT.md).

**Completed later the same day:** one complete run of `6858b23` passed: 142 backend, 163 frontend, 272 browser, 7 production-build; none failed or skipped ([checkpoint](STAGE_03_FINAL_VERIFICATION_CHECKPOINT.md)). The gates are restated in the [closure report](STAGE_03_CLOSURE_REPORT.md).
