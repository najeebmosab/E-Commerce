# Security Audit

2026-12-11. Self-review by the AI agent that also fixed the findings; **not an independent or external penetration test.** All probes were local, against this project and the disposable database `ECommerce_Test_E2E`.

## Verdict

No critical or high finding in the application. One **high** advisory set remains unresolved in a development tool (S-1), so the gate "no unresolved high or critical" is **not met** without an owner exception.

## Findings

### S-1 `tar` advisories — OPEN

| | |
|---|---|
| Severity | High (as published). Exposure here: development machine only |
| Affected | `frontend/package-lock.json`: `tar@7.5.24` via `@angular/cli@21.2.33` → `pacote@21.5.1` → `tar`, and → `@npmcli/run-script@10.0.4` → `node-gyp@12.4.0` → `tar` |
| Evidence | `npm audit`: 18 findings (1 high, 17 moderate, the moderate ones in the same build-tool chains). `npm audit --omit=dev`: 0. About 22 GHSA entries on `tar` (symlink escape, denial of service, PAX header parsing), for example GHSA-mpg7-vg3p-wc3m, GHSA-7c32-79xj-j3jp |
| Impact | A malicious package archive could write outside its folder when the CLI unpacks it (`ng add`, `ng update`). Nothing of it is shipped to browsers or the server |
| Remediation | No compatible fix: only `tar` 8 is fixed, and `pacote` and `node-gyp@12` require `^7`. `npm audit fix` on a copy changed nothing. An `overrides` to 8 would force an incompatible version |
| Fix status | Not fixed. Proposed: time-limited exception, ending before deployment |
| Verification | Rechecked on the final revision |

### S-2 Server error from client input — FIXED (D-001)

| | |
|---|---|
| Severity | Medium |
| Affected | `Application/Features/Auth/Contracts.cs` |
| Evidence | `"language": ""` → HTTP 500 from a database constraint |
| Impact | Anonymous callers could cause errors and error-log noise. No data exposed |
| Remediation / status | Dedicated validator. Fixed in `5b97060` |
| Verification | 5-case integration test passes; response is 400 |

### S-3 Session records kept for ever — FIXED (D-002)

Low. Expired sessions and token hashes accumulated although the data dictionary promises deletion after 30 days. Fixed in `5b97060`; integration test passes.

### S-4 Audit trail lacked the user — FIXED (D-003)

Low. The request log now carries the user id and no e-mail. Fixed in `5b97060`; integration test passes.

### S-5 Shared browser showed the previous account — FIXED (D-008)

Low. On a shared browser a second tab kept showing the earlier user's name and e-mail. Fixed in `7c10126`; unit and browser tests pass.

## Controls Verified

Live requests against the running API, plus the integration tests.

| Area | Result |
|---|---|
| Passwords | PBKDF2-HMAC-SHA512, 210,000 iterations (confirmed in the stored hash); common and over-long passwords refused |
| Refresh tokens | Only a 32-byte hash stored; cookie `__Secure-rt`, HttpOnly, Secure, SameSite=Strict, path `/api/v1/auth` |
| Rotation and reuse | Reuse within 10 s → 409, nothing issued; after 10 s → 401 and the session and its access token are revoked |
| Access tokens | 600 s; tampered role, `alg=none` and garbage → 401; held in memory only (no token in web storage) |
| Sign-out, reset, deactivation | The old access token is refused on the next request |
| CSRF | Missing header, foreign `Origin`, `Origin: null` → 403 |
| Mass assignment | `role` in register or profile → 400; registration creates a Customer |
| Enumeration | Unknown e-mail and wrong password answer identically; forgot-password always 202 |
| Rate limiting and lockout | 7 sign-ins: five 401 then two 429 with `Retry-After: 60`; lockout covered by tests |
| Input | Malformed JSON and wrong types 400; wrong content type 415; body over 64 KB 413 |
| Injection | No raw SQL calls outside migrations; SQL-like input rejected or stored as text |
| XSS | No `innerHTML` or `bypassSecurityTrust` in the frontend; markup in a name is returned as JSON and displayed as text |
| Headers | CSP, `nosniff`, referrer and permissions policies present; no `Server` header. HSTS is off in development by design |
| Hosts and CORS | Foreign `Host` → 400; foreign preflight gets no `Access-Control-Allow-Origin`; HTTP redirects to HTTPS |
| Errors and logs | RFC 9457 responses without stack traces; logs searched: no password, e-mail, token or cookie |
| Authorization | Backend enforces it: the endpoint matrix test covers anonymous, Customer and Admin. Frontend guards are convenience only |
| Reset link | Single use, one hour; removed from the address bar after loading |
| Development-only surface | OpenAPI served only in development; startup fails without a signing key |

## Secrets

Pattern scan of the whole Git history (private keys, cloud and GitHub keys, JWTs, `Password=`, signing keys): one hit, a deliberately fake value in `ProbeController.cs` used to prove secrets are not echoed. No sensitive file name was ever tracked.

## Not Covered

- SEC-07 and SEC-09 to SEC-16 test features that do not exist yet.
- SEC-22 (full OWASP checklist) and SEC-23 (least-privilege SQL login) belong to Stage 09. Development uses Windows authentication with full rights.
- No HTTPS or proxy configuration for production exists to test. Behind a proxy, rate limiting needs forwarded headers.
- Real e-mail delivery is not implemented.
