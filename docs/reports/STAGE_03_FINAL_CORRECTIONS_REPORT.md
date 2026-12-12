# Stage 03 Final Corrections Report

Date: 2026-12-12. Follows the owner's manual review. **Stage 03 is not closed; it awaits the owner's acceptance. Stage 04 has not started.**

**Application source verified: `4e516e8`.** Final code revision: `6858b23`, which differs from it by one added wait in one browser test. **A complete run on `6858b23` was not finished** (see [Verification](#verification)). Baseline: `f1842a2` (code of `7aba776`).

## Summary

| ID | Problem | Result |
|---|---|---|
| VR-001 | Translation keys on the sign-in page | Fixed |
| VR-002 | Translation keys in the tab title | Fixed |
| VR-003 | Messages while a dialog is open | Fixed |
| VR-004 | Largest paint | Account pages about 0.3 s faster; finding still open |
| VR-005 | Password-like value in the email field | Investigated, not attributed; two form gaps fixed |
| VR-006 | Timed message vanishing under the focus | Found and fixed |

Full records: [defect register](stage-03/DEFECT_REGISTER.md).

## Why the earlier tests missed these

| Problem | Reason |
|---|---|
| VR-001 | Every test served every translation file successfully. None made a request fail or slow |
| VR-002 | Only the home page's title was checked. The gallery test looked for keys in the page body, not in the tab title |
| VR-003 | Messages and dialogs were each tested alone. The limitation was recorded in the self-review but left for Stage 04 |

## Verification

| Check, on `4e516e8` | Result |
|---|---|
| TypeScript, lint, formatting of the application | Passed |
| Frontend unit tests | **163 / 163** in 23 files (was 151) |
| Development and production builds | Passed, no budget warning |
| Production build checks, including gallery exclusion and the content security policy | **7 / 7** (was 4) |
| Browser tests | **271 / 272, one failure** (was 224 / 224) |
| Backend build and tests | 0 warnings, **142 / 142** |
| Translation key parity, three languages | Passed (unit test) |
| Screenshots | 27 / 27 capture tests. Taken before the picture preload was added, which changes nothing that is drawn |

**The failure.** The password-recovery test typed the address before the recovery page had replaced the sign-in page, which has an e-mail field too, so the form was sent empty. The trace shows no recovery request. It is a timing race in the test; neither the application nor that test had changed there.

**After the fix (`6858b23`).** The corrected test passed 6 of 6 times. A second complete run was started; lint, TypeScript and formatting passed, then **Claude Code stopped the run during the unit tests because the machine was critically low on memory**. The remaining checks were not repeated, so there is **no single clean 272 / 272 run** of the final revision. To get one: `./test.ps1`, then in `e2e/`, after `npm --prefix ../frontend run build`, `npx playwright test --config playwright.production.config.ts`.

`e2e/` test files are not all Prettier-formatted; eight were already so before this work.

## Customer journey and authorisation

| Scenario | Result |
|---|---|
| Guest opens the storefront and account pages without signing in | PASS |
| Guest opening `/admin` is sent to sign-in with `returnUrl=%2Fadmin` | PASS (3 languages) |
| Customer opening `/admin` gets "No access" | PASS |
| Administrator signs in and reaches the administration | PASS |
| Return address cannot leave the application | PASS (existing tests) |
| Guest browses, searches, adds to a cart | **NOT YET IMPLEMENTED** (Stage 04 and later) |
| Sign-in asked at checkout; guest cart merges | **NOT YET IMPLEMENTED**; matches BR-CART-03, BR-CHK-01 |
| Administrator cannot shop | **NOT APPLICABLE** today (no cart or order endpoint exists); required by the [authorisation matrix](../security/AUTHORIZATION_MATRIX.md) |

## Visual and responsive review

By eye, on the running application: storefront at eight widths and phone landscape, text at 200%, account pages in Arabic and Hebrew at 320 px, administration at 320 to 1920 px, every gallery section in English, Arabic and Hebrew, light and dark, dialogs with messages, failure screens, and a side-by-side comparison with [the approved design](../design/final/). **No new visual defect.** Differences from the design remain those listed in the [Stage 03 visual report](STAGE_03_VISUAL_REPORT.md). Matters of preference are listed as [observations](stage-03/DEFECT_REGISTER.md#observations-for-the-owner-not-classed-as-defects). The design reference was not changed.

Automated: no sideways overflow, 200% text, keyboard and focus, axe (including an open dialog with a message). Chromium only.

## Performance

| Page | Largest paint before → after | First paint before → after | Blocking time after |
|---|---|---|---|
| `/` | 3.96 → 3.96 s | 3.29 → 3.36 s | 0 ms |
| `/sign-in` | 4.12 → 3.85 s | 3.29 → 3.37 s | 50 ms |
| `/register` | 4.12 → 3.85 s | 3.29 → 3.37 s | 52 ms |

Initial transfer 97.34 → 99.16 kB. Method and detail: [performance findings](PERFORMANCE_FINDINGS.md#stage-03-final-corrections-2026-12-12). PF-001 and PF-002 are unchanged; PF-003 stays open.

## Security

No new or changed dependency, no database or server change, content security policy unchanged and respected. [SE-001](../security/SECURITY_EXCEPTIONS.md) reviewed: **not fixed**, no compatible `tar` release. `npm audit`: 1 high (SE-001), 17 moderate, all in build tools; `--omit=dev`: 0. No saved browser credential was read or changed.

## Evidence

All under [stage-03/final-review/](stage-03/final-review/). Earlier pictures are untouched.

| What | Where |
|---|---|
| Sign-in, English | [phone](stage-03/final-review/sign-in/en-phone.png), [desktop](stage-03/final-review/sign-in/en-desktop.png) |
| Sign-in, Arabic | [phone](stage-03/final-review/sign-in/ar-phone.png), [desktop](stage-03/final-review/sign-in/ar-desktop.png) |
| Sign-in, Hebrew | [phone](stage-03/final-review/sign-in/he-phone.png), [desktop](stage-03/final-review/sign-in/he-desktop.png) |
| Before the fix (VR-001 reproduced on the baseline build) | [picture](stage-03/final-review/failures/before-fix-keys.png) |
| Failure handling | [English shown instead of Arabic](stage-03/final-review/failures/arabic-unavailable-english-shown.png), [no texts at all](stage-03/final-review/failures/no-texts-ar.png) |
| Tab titles | [browser-titles.txt](stage-03/final-review/browser-titles.txt) (screenshots cannot show the tab) |
| Dialogs with messages | [dialogs/](stage-03/final-review/dialogs/) |
| Arabic and Hebrew at 320 px | [mobile/](stage-03/final-review/mobile/) |
| Administration | [admin/](stage-03/final-review/admin/) |
| Storefront, gallery, forms, interactions | [pages/](stage-03/final-review/pages/) |

## Remaining limitations

| Limitation | Record |
|---|---|
| What made the translation request fail on the owner's machine is unknown | VR-001 |
| Translation files keep the same name between releases: the host must not cache them without revalidation, or new texts could show as keys after a release | [Next tasks](../../NEXT_TASKS.md#before-deployment) |
| A new side panel must include `<app-dialog-toasts />` itself; dialogs get it from the sheet frame | VR-003 |
| New Arabic and Hebrew texts (`common.ui.failure.language`, the failure screen) need native review | DV-01 |
| No screen reader, real device or non-Chromium test. No claim of WCAG conformance, and no independent security review | [Deferred verification](../testing/QUALITY_GATES.md#deferred-verification) |
| `tar` advisory open | SE-001 |

## Readiness

The corrections are made and checked, with the limitations above and **one item outstanding: a complete, clean test run on `6858b23`**. **Closing Stage 03 is the owner's decision.**
