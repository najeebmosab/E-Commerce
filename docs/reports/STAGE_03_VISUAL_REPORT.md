# Stage 03 Visual Report

Date: 2026-12-11. All 113 pictures are of the running application (development server, API, test database), taken by `e2e/tests/screenshots-stage-03.spec.ts`. To take them again: `npx playwright test screenshots-stage-03` in `e2e/`.

**Owner visual approval is still required. Nothing here replaces it.**

## Where to look first

| Question | Picture |
|---|---|
| Home on a phone and a desktop | [phone](stage-03/screenshots/storefront-shell/home-phone.png), [desktop](stage-03/screenshots/storefront-shell/home-desktop.png) |
| Arabic and Hebrew on the smallest phone | [Arabic](stage-03/screenshots/rtl/home-320-ar.png), [Hebrew](stage-03/screenshots/rtl/home-320-he.png) |
| Administration | [desktop](stage-03/screenshots/admin-shell/desktop-en-light.png), [Arabic desktop](stage-03/screenshots/admin-shell/desktop-ar-light.png), ["More" in Hebrew, dark](stage-03/screenshots/admin-shell/more-menu-he-dark.png) |
| Sign in | [phone](stage-03/screenshots/auth/sign-in-phone.png), [desktop](stage-03/screenshots/auth/sign-in-desktop.png) |
| Products and lists | [desktop](stage-03/screenshots/gallery/display-desktop-en-light.png), [Hebrew phone, dark](stage-03/screenshots/gallery/display-phone-he-dark.png) |
| Forms | [desktop](stage-03/screenshots/gallery/forms-desktop-en-light.png), [with errors](stage-03/screenshots/interactions/form-errors-phone.png) |
| Dialogs | [sheet](stage-03/screenshots/interactions/sheet-phone-en.png), [confirmation, Arabic dark](stage-03/screenshots/interactions/confirm-phone-ar.png), [tablet form](stage-03/screenshots/interactions/form-dialog-tablet-en.png) |

## Index

All under [stage-03/screenshots/](stage-03/screenshots/).

| Folder | Count | Content |
|---|---|---|
| `storefront-shell/` | 5 | Phone, desktop, tablet and phone landscape, with footer |
| `admin-shell/` | 12 | 320 px, phone, desktop and "More", in English light, Arabic light, Hebrew dark |
| `auth/` | 16 | Sign in, register, forgot, reset, expired link, access denied, not found, profile; phone and desktop |
| `gallery/` | 30 | Six gallery sections in five combinations of size, language and theme |
| `interactions/` | 20 | Form errors, sign-in problems, sheets, confirmation, preferences, side panel, toast, language menu |
| `responsive/` | 9 | 320×568, 390×844, 430×932, 768×1024, 1024×768, 1440×900, 1920×1080, 3840×2160, and 200% text |
| `rtl/` | 21 | Home and sign in at 320, 390, 430 in three languages; desktop home |

## Comparison with the approved design

Compared side by side with [design/final/screenshots/](../design/final/screenshots/): home, sign in, profile and the administration frame.

**Matches:** colours in both themes, the two typefaces, the "tessel" corner shape, product stages, pill buttons and fields, the sign-in layout on phone and desktop, the dark side rail, the phone tab bar, bottom sheets.

**Intended differences:**

| Difference | Reason |
|---|---|
| No category links, search, cart or their tabs | Progressive navigation: those pages do not exist |
| The home page is a short introduction, not the catalog home | The catalog is a later stage |
| Administration shows one "Overview" page, not the dashboard | Dashboards are a later stage |
| Language menu and theme button in the header, instead of one preferences button | Kept from Stage 02: both remain one tap away at every size |
| The phone sign-in page keeps the normal header, not a back arrow | Kept from Stage 02 |
| No demonstration note on sign in; no shop address in the footer | The design's text is invented sample content |

## Defects found by looking, and fixed

Automated checks had passed on all of these.

| Defect | Cause | Fix |
|---|---|---|
| A yellow square behind the icon of every message | The class name `mark` is Bootstrap's text highlight | Renamed |
| "Customer:maya@…" with no space on list cards | The template drops the space between the two elements | Spacing added |
| With text at 200%, "Considered" broke into two pieces | The heading grew wider than the screen | Size limited by screen width |
| The "Preferences" row in "More" was indented differently | Default button padding | Removed |
| The side panel's close button touched its title (gallery) | Missing alignment | Moved to the end |

Each is covered by a test, except the close button, which is in the gallery only.

## Still worth the owner's eye

- On a 3840×2160 screen the content stays centred at its maximum width, with generous margins, as the design specifies.
- With text at 200% on a phone, the header buttons wrap onto extra lines. Nothing is cut off.
