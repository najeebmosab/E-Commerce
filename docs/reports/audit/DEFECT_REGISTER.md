# Defect Register

Audit of 2026-12-11. Starting revision `a8f60f4`; backend fixes in `5b97060`, frontend fixes in `7c10126`.

## Fixed

| ID | Severity | Defect | Fix commit |
|---|---|---|---|
| D-001 | Medium | An empty `language` returned 500 | `5b97060` |
| D-002 | Low | The documented session cleanup did not exist | `5b97060` |
| D-003 | Low | The request log did not name the signed-in user | `5b97060` |
| D-004 | Medium | The admin header scrolled sideways at 320 px | `7c10126` |
| D-005 | Medium | With text at 200%, every page scrolled sideways | `7c10126` |
| D-006 | Medium | Keyboard focus was hidden behind the bottom tab bar | `7c10126` |
| D-007 | Low | A reload with the server down did not say so | `7c10126` |
| D-008 | Low | A tab kept showing the old account after another tab signed in | `7c10126` |
| D-009 | Medium | In Arabic and Hebrew, e-mail field labels and errors ran left to right | `7c10126` |
| D-010 | Low | The not-found page had no header or navigation | `7c10126` |
| D-011 | Low | Result headings showed a focus box as if they were controls | `7c10126` |
| D-012 | Low | The sign-in picture weighed 264 KB | `7c10126` |
| D-013 | Low | Four statements in the documents were out of date | documentation commit |

### D-001 Empty language returns 500

- **Reproduce:** `POST /api/v1/auth/register` with `"language": ""`. Test before the fix: expected `400`, got `500`.
- **Cause:** `RegularExpressionAttribute` accepts an empty string; the check constraint `CK_AspNetUsers_PreferredLanguage` then refused the insert.
- **Affected:** register, forgot-password, profile update. Breaks AC-NFR-05 (never a 5xx for bad input).
- **Fix:** a `SupportedLanguage` validation attribute in `Application/Features/Auth/Contracts.cs`.
- **Regression test:** `Registration_accepts_only_a_supported_language_or_none` (5 cases). Pass.

### D-002 Session cleanup missing

- **Evidence:** `BACKEND_ARCHITECTURE.md` lists `SessionCleanupService` and `DATA_DICTIONARY.md` says sessions are purged 30 days after expiry; no such code existed.
- **Impact:** session and token rows grow without limit.
- **Fix:** `Infrastructure/Identity/SessionCleanupService.cs`, runs at start and every 24 hours; tokens cascade.
- **Regression test:** `Sessions_that_ended_over_thirty_days_ago_are_deleted_with_their_tokens`. Pass.

### D-003 No user id in the request log

- **Evidence:** the architecture says log entries carry the user id; the request log did not.
- **Fix:** `Api/Middleware/RequestLoggingMiddleware.cs` logs the id, or `anonymous`. Only the request log line carries it, not every log entry.
- **Regression test:** `The_request_log_names_the_signed_in_user_by_id_only` (also checks the e-mail is absent). Pass.

### D-004 and D-005 Sideways scrolling

- **Reproduce:** `/admin` at 320 px: scroll width 328 px (English). Any page at 320 or 390 px with the root font at 200%: 611 to 652 px.
- **Cause:** headers could not wrap; the hero's aspect ratio, price cards, a long sample word, a long e-mail and long headings set a minimum width. Bootstrap's right-to-left build omits `.text-break`.
- **Standard:** WCAG 1.4.4, 1.4.10.
- **Fix:** header wrapping, minimum-width and word-breaking rules.
- **Found while fixing:** the first version of the fix put the storefront header on two lines at 320 px even at normal size. Removed before commit; now asserted by a test.
- **Regression tests:** `e2e/tests/reflow.spec.ts`. Pass.

### D-006 Focus obscured

- **Reproduce:** at 320×568 or 844×390, Tab through a form; the focused field lands under the fixed tab bar.
- **Standard:** WCAG 2.4.11.
- **Fix:** `scroll-padding-block` in `styles/_base.scss`, including room for an error line that appears as focus moves.
- **Regression test:** "keyboard focus is never hidden behind the header or bottom bar" at both sizes. Pass.

### D-007 Silent failure on reload

- **Reproduce:** signed in, make the API unreachable, reload. The sign-in page said only "Sign in to continue."
- **Fix:** `AuthService.unreachable`; the sign-in page shows "Cannot reach the server".
- **Tests:** unit test in `auth.service.spec.ts`; browser test in `auth.spec.ts`. Pass. Screenshot `screenshots/states/reload-while-server-down--390--en.jpg`.

### D-008 Stale account in a second tab

- **Reproduce:** tab A signed in as one user; sign in as another in tab B. Tab A kept showing the first user, and would have switched silently when its token expired.
- **Fix:** sign-in is broadcast with the user id; other tabs follow.
- **Tests:** two unit tests; one browser test. Pass.

### D-009 Right-to-left labels

- **Reproduce:** `/register` in Arabic, submit empty. The e-mail error rendered left to right (full stop on the wrong side).
- **Cause:** the `type="email"` input of `app-form-field` stayed on the host element, where Bootstrap's `[type=email] { direction: ltr }` rule matched the whole field.
- **Fix:** the host removes the `type` attribute (`shared/ui/form-field.ts`). Typed addresses still run left to right.
- **Tests:** unit test; browser test "labels and error messages read right to left" (ar, he). Pass.
- **How found:** looking at the screenshots. No automated check had reported it.

### D-010 Not-found page without navigation

- **Fix:** the wildcard route renders inside the storefront layout. Tests in `app.routes.spec.ts` and `foundation.spec.ts`. Pass.

### D-011 Focus box on headings

- Result headings receive focus so they are read out; they are not controls. The outline is removed for them only (`styles/_auth.scss`). Verified by screenshot.

### D-012 Heavy artwork

- `auth-hero.png` (263,774 bytes) became `auth-hero.webp` (32,544 bytes), with intrinsic size attributes corrected. Sign-in LCP in the throttled lab run went from 5.03 s to 3.01 s.

### D-013 Outdated documents

Middleware order in `BACKEND_ARCHITECTURE.md`; quality targets described as unapproved in `ACCEPTANCE_CRITERIA.md`; "No stage has started" and the Stage 02 endpoint list in `IMPLEMENTATION_ROADMAP.md`.

### Test defect

"Two tabs reloading together both stay signed in" reloaded a tab that was still restoring its session, and failed once. It now waits for both tabs first; 4 of 4 repeats and the final run passed. The behaviour it exposed is O-005.

## Open

Status after the owner decisions of 2026-12-11: O-001 temporary exception [SE-001](../../security/SECURITY_EXCEPTIONS.md), not fixed; O-002 approved (DEC-054); O-003 and O-004 open as [PF-001 and PF-002](../PERFORMANCE_FINDINGS.md); O-005, O-008 and O-009 [deferred](../../testing/QUALITY_GATES.md#deferred-verification).

| ID | Severity | Item | Needs |
|---|---|---|---|
| O-001 | High (development tool only) | `tar` 7.5.24 advisories, through Angular CLI | Owner decision |
| O-002 | Policy | Dependency licences outside the approved list | Owner decision |
| O-003 | Low | Sign-in p95 over the 800 ms target in two of three runs (898, 1020, 794 ms) | Owner decision: accept, or review hashing cost |
| O-004 | Low | Blocking time 731 to 1228 ms with the CPU slowed 4×; target 300 ms | Measure properly when real pages exist |
| O-005 | Low | A reload that interrupts a token refresh loses the new cookie; the user may have to sign in again, and presenting the old token after 10 s ends the session | Accepted trade-off of token rotation unless the owner wants a longer window |
| O-006 | Info | A `GET` on a `POST`-only address answers 404, not 405 | Nothing now |
| O-007 | Info | The switch on the temporary home page is 32×16 px; its clickable label meets the target size | Goes with that page |
| O-008 | — | Arabic and Hebrew text has not been reviewed by a native speaker | A person |
| O-009 | — | Coverage floors in `QUALITY_GATES.md` have never been measured | Approval to add two coverage packages |
| O-010 | Info | No administration endpoint exists yet; the admin rule is proven with a test-only controller | Stage 04 onward |
