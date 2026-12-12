# Stage 03 Visual Review: Defect Register

Opened 2026-12-12 after the owner's manual review. Fixed in `4be82f8` to `8bc7eb2`. Paths are under `frontend/src/app/` unless stated.

| ID | Subject | Severity | Status |
|---|---|---|---|
| VR-001 | Translation keys shown instead of text | High | **Fixed** (mechanism reproduced; what made the request fail on the owner's machine is not known) |
| VR-002 | Translation keys in the tab title | Medium | **Fixed** |
| VR-003 | Message hidden from screen readers and able to cover an open dialog | Medium | **Fixed** (screen reader not tested by ear) |
| VR-004 | Late largest paint on account pages | Low (finding) | **Improved; accepted by the owner for Stage 03** (DEC-062). PF-003 kept |
| VR-005 | Password-like value in the email field | Low | **Closed, accepted by the owner** (DEC-062). Value **not attributed**; two form gaps fixed |
| VR-006 | A timed message could disappear while it had the focus | Low | **Fixed** (found while correcting VR-003) |

## VR-001 Translation initialisation

| | |
|---|---|
| Reproduce | Make one of `i18n/*/en.json` fail once, then open `/admin` signed out. The sign-in page shows `auth.signIn.heading` and so on. Arabic works; switching back to English still shows keys |
| Root cause | 1. The four files are joined, so one failure lost all of them, with no retry. 2. ngx-translate 17 keeps the failed request; a later `use()` of that language downloads the files again but never stores them, so it stayed broken until a full reload. The start-up code swallowed the error |
| Files | `core/i18n/translation-loader.ts`, `core/i18n/language.service.ts`, `app.ts`, `shared/ui/feedback/texts-unavailable.ts`, `public/i18n/common/*.json` |
| Correction | Each file has a timeout and two retries. A failed language is forgotten so the next attempt is real. At start-up the page falls back to English; on a failed switch it stays in the current language; both say so. With no texts at all, a short message with a retry button replaces the page |
| Regression tests | `core/i18n/language-loading.spec.ts` (5; all failed on the old code), `e2e/tests/translations.spec.ts`, `e2e/production/translations.spec.ts` |

## VR-002 Tab titles

| | |
|---|---|
| Reproduce | Open `/dev/gallery` directly: the tab says `gallery.pageTitle · Tessel`, every time. `auth.signIn.title · Tessel` appears with VR-001 |
| Root cause | The title followed language changes only. The gallery's texts are added to the current language after the page opens, which is a translation change |
| Files | `core/i18n/translated-title-strategy.ts` (still the one place for titles) |
| Correction | Also follows translation changes; a missing text gives "Tessel", never the key |
| Regression tests | `core/i18n/translated-title-strategy.spec.ts`, titles of every route in `e2e/tests/translations.spec.ts`; list in [browser-titles.txt](final-review/browser-titles.txt) |

## VR-003 Messages and dialogs

| | |
|---|---|
| Reproduce | Open a sheet, raise an error message |
| Root cause | The one message area is outside the dialog. ng-bootstrap marks everything outside `aria-hidden` and traps the keyboard inside; the message floated over the dialog's actions |
| Files | `core/notifications/toast.service.ts`, `shared/ui/feedback/toast-outlet.{ts,scss}`, `shared/ui/overlays/sheet-frame.ts`, `dev/gallery/gallery-overlays.ts` |
| Correction | Every dialog frame has its own message area with its own live regions; exactly one area draws the messages (the topmost dialog, otherwise the page). It takes its own room above the actions. No `z-index` change. A side panel adds `<app-dialog-toasts />` itself |
| Regression tests | `shared/ui/feedback/toast-outlet.spec.ts`, `e2e/tests/toast-dialog.spec.ts` (4 sizes × 3 languages × 2 themes, keyboard, focus, axe, side panel) |

## VR-004 Performance

See [performance findings](../PERFORMANCE_FINDINGS.md#stage-03-final-corrections-2026-12-12).

## VR-005 Autofill

| | |
|---|---|
| Report | The owner's browser showed a password-like value in the email field |
| Checked | Sign-in: `username` and `current-password`, types, names and ids are correct. No form value is stored (web storage holds only language and theme); each visit builds new, empty controls. Invalid addresses are refused on sign-in, register and forgot password before anything is sent |
| Conclusion | No application path that could put a password into the email field was found. The likeliest source is a credential saved by the browser's password manager; **not confirmed**, because saved credentials were deliberately not looked at |
| Gaps found and fixed | Register and forgot password marked the account field `email` instead of `username`; the reset form had no account field at all, so a password manager could save the new password against the wrong name |
| Files | `features/auth/{register,forgot-password,reset-password}.page.ts` |
| Regression tests | `e2e/tests/translations.spec.ts` (attributes, refused values) |
| For the owner | If a wrong entry is already saved in your browser, only you can remove it, in the browser's password settings |

## VR-006 Timed message under the focus

| | |
|---|---|
| Reproduce | Tab to a success message's button and wait four seconds: it disappears and the focus is lost, out of the dialog if one is open |
| Root cause | The timer ignored focus |
| Correction and test | The clock stops while the message has the focus; `toast-outlet.spec.ts` |

## Observations for the owner (not classed as defects)

| Observation | Note |
|---|---|
| With text at 200%, the header takes three rows on a phone | Nothing is cut off or overlaps |
| At 320 px an e-mail address can break at its hyphen | Long addresses have to wrap somewhere |
| The date field shows the browser's own format (`mm/dd/yyyy`), also in Arabic and Hebrew | Native control, gallery only today; decide before a real date field (Stage 04 or later) |
| A page message sits over the content above the tab bar until it goes or is closed | As designed |
| The language choice is not copied to other open tabs | Never was; a new tab picks it up |
