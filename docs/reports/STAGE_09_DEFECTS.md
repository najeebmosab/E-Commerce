# Stage 09 Defects and Findings

Stage 09 is **implemented and awaiting owner review**; it is not closed. Application revision `a5e2883` (R).

## Defects found in the product and fixed

| ID | Severity | Finding | Found by | Fix | Regression test |
|---|---|---|---|---|---|
| D9-01 | Medium | `PUT admin/products/{id}/options` with `[null]` (as the options list or as an option's values) answered **500**. An administrator-only route; no data exposed or changed | Write-endpoint fuzz with a real product id (the generic fuzz with ids 1, 0 and the maximum did not reach it because product 1 did not exist) | `NoNullEntriesAttribute` now checks any list, not only arrays (`Carts.cs`), and is applied to `OptionInput.Values` and `OptionsInput.Options` (`Variants.cs`) | `WriteEndpointFuzzTests` (both), the cart regression test |
| D9-02 | Medium (layout) | The administration overview scrolled sideways by 13 px at 320 px with 200 % text once the sales total had four digits (the earlier test used an empty shop, so it never showed) | Full Chromium run: three failures (English, Arabic, Hebrew) | `dashboard.page.scss`: the period totals are one column by default, two from 30 em, four from 40 em; long amounts may wrap | `reflow.spec.ts` now places a paid ₪1,450 order first; verified **red without the fix and green with it** |

## Findings documented, not fixed

| ID | Class | Finding | Why it stays |
|---|---|---|---|
| D9-03 | Development only | `npm audit --omit=dev` reports a moderate `semver` 7.7.4 finding (GHSA-rfgr-cjwv-66j6) in the build-time compiler chain. The earlier "0" claim in three documents was wrong from the moment the advisory was published and has been corrected | `npm audit fix` changes nothing and a manual update mangles the lock file; not in the bundle. Revisit with SE-001 |
| SE-001 | Development only | High `tar` 7.5.24 in the Angular CLI chain | Owner decision 2026-12-19: accepted for portfolio closure; no Angular 22. Reassess before public deployment |
| PF-002 | Unmet target | Blocking time 510 ms on the home page and 375 ms on the product list (target 300) | Client-side start-up cost; needs an owner decision (see the performance report) |
| PF-003 | Unmet target, owner-accepted limitation | LCP about 4.3 to 5.2 s on the product pages (target 2.5 s) | Owner decision 2026-12-19: no SSR, no redesign |
| PF-005 | Open, accepted since Stage 08 | Dashboard summary p95 550 to 1,273 ms at ten simultaneous requests (target 500); about 100 ms alone | An index or cache change needs evidence and approval |
| T9-01 | Test limitation | Firefox: the electronic-payment retry test is flaky (stays on "Waiting for the payment result…" in some repeats); the payment notification was answered immediately in the logs; cause not established. The same test passes in the Chromium runs | Needs a Firefox-specific investigation; no product rule failed |
| T9-02 | Test environment limit | WebKit refuses a `Secure` cookie from `http://localhost`, so session flows cannot run over the usual dev address. Over HTTPS (`E2E_WEB_HTTPS=1`) 40 of 60 pass; most failures are lazy chunks refused on the dev server's self-signed certificate | Needs a trusted certificate or a real Safari. Deferred (DV-05) |
| T9-03 | Observation | WebKit chose the base picture address instead of `?w=480` on the product page | Different `srcset` selection; not investigated; no functional effect seen |
| T9-04 | Observation | The "30 days" filter chip on the administration overview extends past the viewport at 320 px inside a clipping container (no page scroll) | Clipping, not overflow of the page; left as it is |
| T9-05 | Harness | Firefox and WebKit word a cancelled request differently (`NS_BINDING_ABORTED`, `Load request cancelled`); the test filter knew only Chromium's text | **Fixed** in `e2e/tests/support.ts` |
| T9-06 | Harness | The reconciliation hook (`ECOMMERCE_TEST_RECONCILE`) failed silently since Stage 08 added a second result set to the script, and overwrote its output per database | **Fixed** in `TestDatabase.cs`: reads the rule table and appends one block per database |

## Cleanup done (not defects)

- Removed two stray, tracked, old copies of the product editor (`frontend/product-editor.page.html` and `.scss`); nothing referenced them.
- `.mcp.json` (a local Playwright tool configuration) untracked and ignored.
- MIT `LICENSE` added.
- Documents reconciled: PF-004 (picture) and PF-005 (dashboard) are now distinct everywhere; SE-001 review rows for Stages 06 to 08 added; the "next review: Stage 04" text removed; the security test plan header updated.
- The security test plan (SEC-01 to SEC-23) was reconciled against real test names; every item has an automated check or a recorded manual result (see the security review report).
