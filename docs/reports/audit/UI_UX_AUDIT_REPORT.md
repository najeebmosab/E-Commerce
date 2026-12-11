# UI, Responsive, Localisation, Theme and Accessibility Audit

2026-12-11, final code revision `7c10126`, running application in Chromium.

| Area | Verdict |
|---|---|
| Fidelity to the approved design | PASS for what exists |
| Responsive | PASS |
| Localisation and right-to-left | PASS; native-language review outstanding |
| Light and dark themes | PASS |
| Accessibility, automated and keyboard | PASS |
| Accessibility with a screen reader | BLOCKED: needs a person |

**This is not a claim of WCAG 2.2 AA conformance.** Automated scans catch only part of it.

## Method

Every page (home, sign-in, session expired, register, forgot, reset, invalid reset link, unauthorized, not found, account as customer and as administrator, home signed in, administration) in 3 languages × 2 themes × 11 viewports: 320×568, 390×844, 430×932, 768×1024, 1024×768, 1440×900, 1920×1080, 3840×2160, 844×390, 932×430 (landscape) and 320×256 (equivalent to 400% zoom). Each combination: horizontal overflow, clipped controls, console errors, failed requests, target size; axe (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`, best practice); Tab-through for obscured focus. Plus text at 200%. Then the screenshots were looked at.

Result on the final revision: one finding, the 32×16 px switch on the temporary home page (O-007). No axe violation, overflow, console error or failed request beyond the expected anonymous refresh 401.

## Design Fidelity

The sign-in page was placed beside the approved prototype (`docs/design/final/screenshots`, PG-S08): same split layout, artwork shape, type, field and button styling; on phones the artwork sits above the form. Differences are features of later stages (search, categories, cart, the four-item tab bar) and the prototype's demo note. Tokens, fonts and the shared shapes carry through the other pages. The home page is a temporary development screen with no approved design.

## Previously Reported Defects

The sign-in cover picture and the 320 px header overflow in Arabic and Hebrew are **confirmed fixed**: 57/57 `auth-layout` and 48/48 `responsive` browser tests passed at the starting revision and again at the end.

## Localisation

122 keys in each of English, Arabic and Hebrew; none missing, extra or empty. Language persists across reloads and switches without reload; `lang`, `dir` and the left-to-right or right-to-left Bootstrap stylesheet follow it. Dates use the locale in Asia/Jerusalem; prices show ₪. One right-to-left defect found and fixed (D-009).

## Themes

Both themes pass contrast checks on every page and state scanned; the choice persists; with no saved choice the system setting applies.

## States

Loading (button disabled, one request on double submit), field validation, wrong password, duplicate e-mail, server unreachable, failed sign-out, reset sent, expired link, password changed, back button after sign-out (no data shown).

## Defects

D-004, D-005, D-006, D-009, D-010, D-011 — all fixed ([register](DEFECT_REGISTER.md)).

## Screenshots

`screenshots/pages/` — `{page}--{width}--{language}--{theme}.jpg` at 1440 English light, 390 Arabic dark, 768 Hebrew light, and `{page}--390--ar--text-200.jpg`. Full-page captures show the fixed tab bar part-way down; that is how the capture works, not the page.

`screenshots/states/` — interaction states, 390 px English.

## Not Covered

No screen reader, real device, other browser engine or on-screen keyboard. Zoom was emulated by viewport and root font size.
