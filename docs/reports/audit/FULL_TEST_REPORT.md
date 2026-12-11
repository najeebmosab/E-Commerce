# Test Report

2026-12-11. Final run on code revision `7c10126`. No test was skipped, excluded or weakened.

## Results

| Suite | Before (`a8f60f4`) | Final (`7c10126`) |
|---|---|---|
| Backend, unit, architecture and integration (xUnit) | 135/135 | **142/142** |
| Frontend (Vitest) | 59/59 | **63/63** |
| Browser (Playwright, one worker) | 150/150 | **169/169** |
| Concurrency tests, repeated | — | 20/20 |

Browser tests by file (`npx playwright test <file>`, one at a time):

| File | Tests | Time |
|---|---|---|
| `accessibility.spec.ts` | 6/6 | 1.1 min |
| `auth.spec.ts` | 21/21 | 1.7 min |
| `auth-layout.spec.ts` | 57/57 | 3.8 min |
| `foundation.spec.ts` | 12/12 | 1.1 min |
| `reflow.spec.ts` (new) | 16/16 | 1.4 min |
| `responsive.spec.ts` | 48/48 | 1.6 min |
| `screenshots.spec.ts` | 9/9 | 57 s |

The earlier historical result of 95 passed, 34 failed, 21 not run no longer holds: every test runs and passes.

## Failures During the Audit

| What | Kind | Outcome |
|---|---|---|
| Browser runs refused to start: port 4200 in use | Infrastructure: my own dev server was still running | Stopped; rerun |
| Two focus tests in the new file | Test read the position during smooth scrolling; also showed a few pixels of overlap | Test and CSS corrected |
| Two-tab reload test, once | Test race | Test corrected (see register) |

No run was lost to memory. Free memory during the final browser runs: 1.9 to 2.3 GB.

## Added Tests

- Backend (7): empty or unsupported language (5 cases), user id in the request log, session cleanup.
- Frontend (4): server unreachable, follows another account, ignores the same account, no `type` attribute on the form field.
- Browser (19): 16 reflow, focus, header and right-to-left tests; back button after sign-out; server unreachable; account change in another tab.

## Other Checks

Debug and Release builds without warnings; lint, type check and formatting clean; development and production frontend builds; schema parity 0 differences; vulnerability scans (see the security audit).

## Critical Coverage Still Missing

- Line coverage has never been measured, so the floors in `QUALITY_GATES.md` are unproven.
- No test runs the production build behind the API (the API does not serve it yet).
- No Firefox or WebKit run.
