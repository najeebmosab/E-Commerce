# Stage 09 Security Review Report

Stage 09 is **CLOSED (2026-12-19, DEC-103)**; see the [closure report](STAGE_09_CLOSURE_REPORT.md). Reviewed on application revision `a5e2883` (R), 2026-12-19. The only later application change, `e4de718` (R2, one stylesheet rule on a legend), has no security effect; no security result was repeated. No credential, token, signature or personal address appears in this report; test values were random and thrown away.

## Classification used

| Class | Meaning |
|---|---|
| **Blocking** | Must be fixed before this stage can close |
| **Accepted risk** | Known, owner-accepted, documented |
| **Development only** | Exists only in the build tooling or development setup, not in what would be deployed |
| **Before public deployment** | Not a defect in the implementation; must be done or decided before the application faces the public |

**No blocking finding remains.** One real defect was found and fixed in this stage (D9-01, below).

## Result by test (SEC-01 to SEC-23)

| ID | Check | Evidence | Result |
|---|---|---|---|
| SEC-01 | Lockout after five wrong passwords | `Five_failures_lock_the_account…` | Pass |
| SEC-02 | Rate limits answer 429 with `Retry-After` | `Each_order_and_payment_endpoint_is_rate_limited` and the auth tests | Pass |
| SEC-03 | Cookie HttpOnly, Secure, SameSite=Strict, scoped path; no token in web storage | Browser test "keeps tokens out of reach of scripts and web storage"; Production smoke below (cookie `__Secure-rt`, HttpOnly, Secure, path `/api/v1/auth`) | Pass |
| SEC-04 | Rotated token reuse | `Replaying_an_old_token_revokes_the_whole_session`, `Reusing_a_token_within_ten_seconds_issues_nothing_and_revokes_nothing` | Pass |
| SEC-05 | Token unusable after sign-out, reset, deactivation | `SessionTests`, `Deactivation_takes_effect_on_the_very_next_request` | Pass |
| SEC-06 | **Authorization matrix**, every endpoint as anonymous, customer, administrator | `AuthorizationTests.Every_endpoint_has_the_access_the_authorization_matrix_gives_it` (a new endpoint missing from the matrix fails it) | Pass |
| SEC-07 | **Object-level access (IDOR)** | `Another_customers_order_does_not_exist` and the address, invoice, payment and cart equivalents; "the server refuses what the browser hides" | Pass |
| SEC-08 | Client-supplied `role`, `status`, `price`, `customerId` ignored | validation and over-posting tests; **new write-endpoint fuzz** | Pass |
| SEC-09 | Tampered `expectedTotal` | `What_the_client_says_about_prices_or_the_total_is_not_trusted` | Pass |
| SEC-10 | Parallel orders, cancel and expiry | `Ten_requests_with_one_key_at_once_make_one_order`, `Ten_customers_for_the_last_unit…`, `Cancelling_and_cancelling_at_once…` | Pass |
| SEC-11 | Last coupon redemption in parallel | coupon concurrency tests | Pass |
| SEC-12 | Bad signature, old timestamp, altered body | `A_wrong_missing_or_tampered_signature…`, `A_notification_outside_the_replay_window…` | Pass |
| SEC-13 | Replay, wrong amount | `A_captured_notification_replayed_later_changes_nothing`, `A_wrong_amount_or_currency_never_confirms_the_order` | Pass |
| SEC-14 | Simulator off by configuration | `The_sandbox_belongs_to_the_buyer_and_is_off_when_disabled`; **Production start refuses `SimulatorEnabled=true`** (below) | Pass |
| SEC-15 | Upload: script, SVG, oversized, 30-megapixel, polyglot | `Files_that_are_not_what_they_say…`, browser "the real server cuts off an oversized upload" | Pass |
| SEC-16 | Traversal in names and in `/media/` | `A_media_address_reaches_only_stored_images` (names must be 32 hex digits and `.webp`) | Pass |
| SEC-17 | No secret in the repository; start without a key | History scan below; `Startup_fails_without_a_usable_signing_key`, `…payment_gateway_secret`; **real Release API in Production mode refused to start** without a key, with a short key, without the gateway secret, without a connection string and with the simulator on | Pass |
| SEC-18 | No secret, password, token, e-mail or stack trace in logs and error responses | Test `Responses_and_logs_carry_no_secrets_or_personal_data`; **Production smoke log search** below | Pass |
| SEC-19 | Markup shown as text; CSP and headers | New `xss.spec.ts` (storefront, cart, checkout, order, invoice, administration; `.eml` is `text/plain`); `Responses_carry_the_security_headers` | Pass |
| SEC-20 | CSRF header and origin check | `Cookie_endpoints_require_the_CSRF_header…`; smoke below (403 without the header and with a foreign origin) | Pass |
| SEC-21 | Dependency audits and licences | Below | Pass with one recorded exception (SE-001) and one new moderate finding (see D9-03) |
| SEC-22 | OWASP Top 10 review | Below | No unresolved high or critical finding |
| SEC-23 | Runtime database privileges | `RuntimePrivilegeTests` | Pass |

### SEC-23: database privileges

Run only in a throwaway `ECommerce_Test_*` database. The local server accepts Windows authentication only, so a SQL login could not connect; the test creates a user without a login, grants read and write, **denies UPDATE and DELETE on `AuditLogEntries`, `StockMovements`, `OrderStatusHistory` and `Refunds`**, and runs as that user. ALTER, CREATE, DROP, TRUNCATE, CREATE INDEX, CREATE USER and the denied statements were all refused (SQL errors 229, 230, 262, 1088, 3701, 15151, 15247). Ordinary reads and updates still work. The second test runs the complete order, payment, refund, failed-delivery, cancel and activity-log flow through the application under that restricted user and it passes. A static search confirmed no application code updates or deletes those four tables.

**Class:** the application works with the reduced rights. **Creating the two real logins (one to migrate, one for runtime) is a before-public-deployment task.** The development database uses one Windows login with full rights; that is development only.

## Production-mode smoke (real Release API, throwaway database)

Release build, `ASPNETCORE_ENVIRONMENT=Production`, secrets by environment variable, a throwaway database that was then dropped.

| Check | Result |
|---|---|
| Startup with no signing key, a 5-character key, no gateway secret, no connection string, simulator enabled | **Each refused to start** with a message naming the setting (and, for the key, how to set it) and no value |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; … object-src 'none'; frame-ancestors 'none'` |
| `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store` on the API | Present |
| `Strict-Transport-Security` | Not present on this run, which was reached on `localhost`; ASP.NET Core's HSTS middleware deliberately skips loopback hosts, so this is expected and proves nothing either way. HSTS is configured for non-Development environments in code; **the header must be confirmed on the real host** (before public deployment) |
| CORS (foreign `Origin`, preflight) | No `Access-Control-*` header; preflight 404. CORS exists only in Development |
| `/openapi/v1.json`, `/swagger`, `/dev/gallery` | 404 |
| Simulator route in Production | 401 (needs the buyer's token and is off by configuration) |
| Errors (404, 401, bad JSON, wrong password) | Problem documents with a `code` and a `traceId` only: no stack, no exception text, no SQL |
| Wrong host header | 400 |
| Refresh without `X-CSRF`, and with a foreign `Origin` | 403 and 403 |
| Webhook with a bad signature | 401 |
| Cookie | `__Secure-rt`, HttpOnly, Secure, scoped to `/api/v1/auth` |

**Log search (SEC-18):** after registering, refreshing, a password-reset request, three wrong sign-ins and a bad webhook, the 29-line application log was searched for the password used, the wrong passwords, the e-mail address, `eyJ` (a token prefix), the signing key, the gateway secret, the admin bootstrap password, `Bearer`, `Set-Cookie`, the cookie name, `X-Signature`, stack-trace text and `Exception`: **0 matches for each**. The log lines are request paths, trace ids and timings. (The `.eml` search is covered by the test that asserts no payment data in the `.eml` and by the xss test.)

## Secrets in Git history

The whole history (**104 commits**, every added line) was scanned for private keys, AWS, GitHub, Slack and OpenAI-style keys, password and secret assignments, connection strings with credentials, personal e-mail addresses and local user paths.

- **0 real findings.** Hits were test fixtures (a deliberately fake `Password=do-not-leak` inside a test string, the shared test password constant, interface "password" labels) and one binary false positive.
- No `.env`, `.pem`, `.key` or `.bak` file was ever tracked.
- **No history rewrite is needed.** None was done.
- For the owner's information before publication: every commit carries the author name and e-mail address from your Git configuration. That is normal and is not a leak, but it becomes public with the history.
- `.mcp.json` (a local Playwright tool configuration, no secrets) remains in earlier commits; it is no longer tracked and is ignored.

## Dependency audit

| Scope | Result |
|---|---|
| .NET (`dotnet list package --vulnerable --include-transitive`) | None |
| `e2e/` | 0 vulnerabilities |
| `frontend/`, all packages | **19** (1 high, 18 moderate) |
| `frontend/`, `npm audit --omit=dev` | **1 moderate** (new, D9-03) |
| PrimeNG / PrimeUI | Not present |

- **SE-001 (high, `tar` 7.5.24)** via `@angular/cli` 21.2.33 → `pacote` and `node-gyp`. Still present. Development tooling only: not in the browser bundle, not in the .NET server. No compatible Angular 21 fix exists. **Owner decision (2026-12-19): accepted for portfolio implementation closure; do not upgrade to Angular 22.** Class: **development only**, with a separate **before-public-deployment** requirement to reassess it.
- **D9-03 (moderate, `semver` 7.7.4, GHSA-rfgr-cjwv-66j6, ReDoS in range parsing)** via `@angular/localize` → `@angular/compiler-cli`. This is a build-time compiler; `semver` is not in the built bundle (searched). **The earlier claim "`npm audit --omit=dev` reports 0" is no longer true** and was corrected in `SECURITY_EXCEPTIONS.md`, `KNOWN_ISSUES.md` and the README. `npm audit fix --dry-run` changes nothing and `npm update semver` rewrites the lock file in an unsafe way, so no dependency was changed. Class: **development only** (build time).
- **Angular patches.** Installed 21.2.27 (framework) and 21.2.33 (CLI); available 21.2.28 and 21.2.34. They were checked and **not applied**: they carry no security fix for the findings above (the CLI patch still depends on the same `pacote` and `tar` 7), so there is no practical benefit and any change would risk the verified build. Angular 22 would still reach `tar` 7 and needs a newer Node; not taken.
- Not touched: other outdated majors (ESLint, TypeScript, Vitest, Sass, ng-bootstrap, ngx-translate), and a patch of `Microsoft.Extensions.DependencyInjection.Abstractions`.

## OWASP Top 10 checklist (SEC-22, AC-NFR-07)

| Item | Assessment | Class of what remains |
|---|---|---|
| A01 Broken access control | Authorization matrix test over every endpoint; ownership checks return 404 for other people's objects; administrators have no cart or address book and cannot be deactivated | None |
| A02 Cryptographic failures | PBKDF2 with 210,000 iterations; signing key and gateway secret validated at start; HMAC-SHA256 webhooks with a 300 s window and replay protection; Secure, HttpOnly cookie | HTTPS and HSTS at the host: before public deployment |
| A03 Injection | EF Core parameters everywhere (no string-built SQL; the only raw SQL is in tests and tools); Angular escaping (no `innerHTML`, no `bypassSecurityTrust`); markup test; **write-endpoint fuzz found no injection and one 500** | None |
| A04 Insecure design | Server-side prices and totals; fixed lock order; idempotency keys; append-only history | None |
| A05 Security misconfiguration | Production refuses unsafe settings; no CORS, OpenAPI or gallery outside Development; headers present | HSTS on the real host; SE-001: before public deployment |
| A06 Vulnerable components | Audits above | SE-001 and D9-03: development only |
| A07 Authentication failures | Lockout, rate limits, rotation with reuse detection, sessions revoked on reset and deactivation | None |
| A08 Software and data integrity | Lock files; signed webhooks; no unsigned deserialization of client objects | None |
| A09 Logging and monitoring | Activity log of administrator actions, with no secrets; application logs searched and clean | Alerting and log retention: before public deployment |
| A10 SSRF | The server makes no outbound request on behalf of the user; media addresses reach only stored files | None |

**No unresolved high or critical finding.**

## Defects found in this stage

| ID | Severity | Finding | State |
|---|---|---|---|
| D9-01 | Medium (a server error, no data exposure) | `PUT admin/products/{id}/options` with `[null]` answered 500 | **Fixed** in `Variants.cs`, with `NoNullEntries` extended to any list; fuzz and cart regression tests pass |
| D9-03 | Low | `npm audit --omit=dev` now reports a moderate build-time `semver` finding | **Documented**, development only |

## Before public deployment (security)

1. Reassess SE-001 and D9-03 against the then-current releases.
2. Create two database logins (migrate, runtime) and run SEC-23 against the real server.
3. Confirm HTTPS, HSTS and the production origin on the real host; set the real `Auth:PublicBaseUrl`.
4. Replace the sandbox gateway and the local `.eml` outbox with real providers, and rotate the secrets.
5. Decide the administrator bootstrap and rotate its password.
6. Alerting, backups and retention.
7. Re-measure PF-001 on the real CPU.
