# Known Issues and Limitations

Status at the end of Stage 09 (2026-12-19). This is the honest list of what this project does **not** do or has **not** verified. It is a portfolio project: nothing here has been deployed, and nothing in it should be read as a statement that the application is ready for public production use.

## Not verified (needs a person or hardware)

| Item | Why it matters | Where recorded |
|---|---|---|
| Native-speaker review of the Arabic and Hebrew texts | Wording may be awkward or wrong; automated checks verify only that every key exists and the layout mirrors | DV-01 |
| Screen-reader testing (NVDA, Narrator, VoiceOver) | Automated scans (axe) find only a part of accessibility problems. **The application is not claimed to meet WCAG 2.2 AA** | DV-02 |
| Real phones and tablets | Touch, on-screen keyboard and safe-area behaviour were tested only with emulated viewports | DV-04 |
| Safari and Firefox in full | Firefox and WebKit ran a smoke subset only; the full suite runs in Chromium. On GitHub Actions (Linux, 2026-12-21): WebKit 60 of 60, Firefox 57 of 60 (Firefox font-download aborts caught by the strict console check; informational). Earlier local results: Firefox 59 of 60 (one intermittent test whose requests never reach the API). WebKit 44 of 60 over an HTTPS development server: the rest is the local test environment (self-signed certificate, a test time budget, and a `Secure` cookie that WebKit refuses on plain `http://localhost`), not a seen application fault; its one real defect, a 320 px checkout overflow, is fixed | DV-05 |
| Performance on a real host | All numbers were measured on one laptop (4 cores, 8 GB) | [performance report](docs/reports/STAGE_09_PERFORMANCE_REPORT.md) |

## Targets not met

| Item | Result | Decision |
|---|---|---|
| **PF-003** Largest Contentful Paint on product list and detail: target 2.5 s | About 4.3 s (detail) to 5.2 s (list) on a simulated mid-range phone (Stage 09 measurement; 4.0 to 4.5 s in Stage 04). The page is rendered in the browser by Angular, so nothing is painted until it has started | Accepted as a portfolio limitation (owner, 2026-12-19). The fix would be server-side rendering or prerendering, a separate future improvement |
| **PF-002** Total Blocking Time: target 300 ms | Home page 510 ms and product list 375 ms in Stage 09; the other pages are within target. Same cause as PF-003: Angular start-up on a CPU slowed four times. Investigated: the Stage 04 build measures 292 to 446 ms on the list on the same machine today (it was recorded at 136 to 158), so the real increase is about +110 ms, spread over a larger framework chunk | **Accepted portfolio limitation** (no safe small fix; no SSR); measure again on the deployment host |
| **PF-001** Sign-in, p95 with 10 at once: target 800 ms | Met in the Stage 09 runs (653 to 758 ms) with a thin margin; failed in earlier stages (794 to 1020 ms). The cost is PBKDF2 with 210,000 iterations on four cores, deliberately not reduced | To be measured on the deployment host; more CPU is the remedy |
| **PF-005** Dashboard summary, p95 with 10 at once: target 500 ms | 550 to 1,273 ms (Release, Stage 09); about 100 ms one request at a time | Accepted (DEC-090); no cache or index |

## Dependencies

| Item | Result |
|---|---|
| **SE-001** `tar` 7 in the Angular build tooling (`@angular/cli` → `pacote`/`node-gyp`) | High advisories, **development tooling only**. Not in the browser bundle or on the server; The only finding `npm audit --omit=dev` reports is a moderate `semver` ReDoS in the build-time compiler chain (`@angular/localize` → `@angular/compiler-cli`), also not in the bundle. No compatible Angular 21 fix exists; Angular 22 would not remove the `pacote` → `tar` 7 path either. Accepted for the portfolio (owner, 2026-12-19). **Reassess before any public deployment.** See [the register](docs/security/SECURITY_EXCEPTIONS.md) |
| Angular 21 | Security support ends June 2027 |

## Behaviour limits

- **Payments are a sandbox.** No real money moves. A built-in simulator plays the gateway and signs its notifications; it can only be enabled in development and refuses to start in Production. The signed notification endpoint is how a real provider would be connected, but none is.
- **E-mail is written to `.eml` files** in development and sent nowhere. Nothing is written in Production.
- **One merge key per cart.** A guest cart is merged into the account once, using one remembered key. A very late retry with an older key can add the items again (capped at the stock).
- **Product-options `[null]`** (found by review in Stage 06): confirmed as a real defect in Stage 09 and fixed.
- **Reload during a token refresh** can in rare cases ask for a new sign-in (a consequence of rotating refresh tokens).
- **Coupon codes** can be tried one at a time (20 quotes a minute per customer). Codes are short and not secret; a longer random code or an attempt counter would be an improvement.
- **Payment notification endpoint is open to the internet** by design, protected by signature, time window and rate limit. A real provider would add an address allow-list.
- **Dashboard chart:** the chart returns to its chart view (from the table view) when the period changes. Cosmetic.
- **Single store, single warehouse, ILS only.** No shipping carriers, taxes by region, returns workflow, reviews or wish lists (see [out of scope](docs/product/OUT_OF_SCOPE.md)).
- **Administration on the narrowest phones (320 px).** Found while photographing the showcase: some administration pages (inventory, orders, coupons, order detail) are a little wider than a 320 px screen, so the right edge is clipped and a horizontal scrollbar can appear; search placeholders and filter chip rows are cut off. The storefront and account pages fit. Not changed (no design change was in scope); the 320 px pictures show it as it is.
- **Arabic checkout address on a phone.** An address mixing Latin and Arabic text can show its punctuation in an odd order (bidirectional text). Seen at 320 px; cosmetic.
- **Simulated history starts before the catalogue's own dates.** The local demo database holds synthetic orders from 2025-12-23 to 2026-12-20, but the original catalogue and its "Initial" stock entries were created in December 2026 and were deliberately not rewritten, so a product's opening stock can be dated after its first simulated sale. Quantities reconcile; only those creation dates look odd. See [business simulation](docs/business-workflows/BUSINESS_SIMULATION.md).
- **No demonstration administrator.** There is no default account and no password in the repository; create one as described in the README.

## Before any public deployment

See the checklist in the [README](README.md#deployment-prerequisites): HTTPS and forwarded headers, secret store, dedicated SQL logins, real e-mail, backups including the uploaded pictures, translation-file caching, serving the frontend, the SkiaSharp library on the host, and re-measuring performance and SE-001 there.
