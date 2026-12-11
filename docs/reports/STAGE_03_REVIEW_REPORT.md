# Stage 03 Self-Review

Date: 2026-12-11. A critical second pass by the same agent that built the stage. **It is not an independent review**; that is Phase 05.

## Looked at

Architecture and reuse, design fidelity, responsive behaviour, accessibility, languages, themes, performance, security, regressions, the production build, dependencies and maintainability.

## Defects found and fixed

| # | Found by | Defect | Root cause | Fix | Regression test |
|---|---|---|---|---|---|
| 1 | Lint | The search box had an output named like a browser event | Name `search` | Renamed `searched` | Lint rule |
| 2 | Gallery tests | The side panel opened from the wrong side in Arabic and Hebrew (gallery) | The code mirrored a position that Bootstrap's stylesheet already mirrors | Always `start` | `gallery.spec.ts` |
| 3 | Screenshots | Yellow square behind message icons | Class `mark` is also Bootstrap's | Renamed | `gallery.spec.ts` |
| 4 | Screenshots | Card labels touched their values | Lost whitespace | Margin | `gallery.spec.ts` |
| 5 | Screenshots | Home heading word broken at 200% text | Font size not limited by width | Limit | `reflow.spec.ts` |
| 6 | Screenshots | One "More" row out of line | Button padding | Reset | `shells.spec.ts` |
| 7 | Screenshots | Side panel close button misplaced (gallery) | Alignment | Moved | None |
| 8 | New 200% test on the gallery | Radio cards, loading outlines and a wide button overflowed at 320 px | Grid items and buttons could not shrink | Allowed to shrink | `reflow.spec.ts` |
| 9 | Code reading | Pagination showed an impossible range ("41–5 of 5") when results shrank | The current page was never limited | Limited when the total is known | `pagination.spec.ts`, failed first |
| 10 | Code reading | The language menu lost its unit test when the temporary screen was removed | Test lived with the screen | Restored | `language-menu.spec.ts` |

## Findings left open

| Finding | Severity | Why left |
|---|---|---|
| Largest paint on sign-in and register 0.2 to 0.3 s later | Low | No target applies; cause not established. [Performance findings](PERFORMANCE_FINDINGS.md) |
| While a dialog is open, a toast is hidden from screen readers and can cover part of the dialog | Low | No real dialog raises a toast yet. Decide when the first one does (Stage 04) |
| Product card, data list, filters, pagination and tabs have only been used with sample data | Low | Their real use starts in Stage 04, which should expect small adjustments |
| The footer and header links will need more room as pages are added | Info | Revisit when the catalog links arrive |

## Assessment

- **Reuse:** one set of navigation components serves both shells and the gallery; account pages now use the shared result screen, notice, chip and product stage instead of their own copies.
- **Abstractions:** two services were added (dialogs, toasts) because several places need them. No table framework, state library or wrapper around Bootstrap was introduced.
- **Security:** no change to authentication, guards or the server. The new error toast cannot display server text.
- **Dependencies:** unchanged.
