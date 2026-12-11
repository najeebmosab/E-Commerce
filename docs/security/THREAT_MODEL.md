# Threat Model

Proportionate to a single-store portfolio application with sandbox payments. Assets, in order: accounts and sessions; customers' personal data; integrity of prices, stock, orders and payment states; secrets.

Trust boundaries: browser → API; gateway simulator → webhook; API → database and file system; administrator → everyone's data.

"Test" refers to [SECURITY_TEST_PLAN.md](SECURITY_TEST_PLAN.md).

| ID | Threat | Mitigation | Residual risk | Test |
|---|---|---|---|---|
| TH-01 | **Authentication abuse:** password guessing, credential stuffing, account enumeration | Rate limit per IP and e-mail, lockout, common-password list, identical responses, slow hashing | Registration reveals that an e-mail exists. Distributed attacks can stay under per-IP limits. An attacker can lock a victim out for 15 minutes. No multi-factor authentication (not in scope) | SEC-01, SEC-02 |
| TH-02 | **Session theft:** stolen refresh cookie or access token | HttpOnly, Secure, SameSite=Strict cookie; token in memory; 10-minute access token; rotation with reuse detection; server-side revocation | Script running in the page (XSS) can act as the user while the page is open. A stolen cookie works until the real user next refreshes | SEC-03, SEC-04, SEC-05 |
| TH-03 | **Broken authorization:** IDOR/BOLA, calling admin endpoints, privilege escalation | Deny by default, admin base controller, ownership inside queries, no role or owner in requests | A new endpoint could forget the filter; the matrix test enumerates all endpoints to catch it | SEC-06, SEC-07, SEC-08 |
| TH-04 | **Price manipulation:** client sends prices, totals or a zero total | All amounts computed on the server; `expectedTotal` only compared, never used; database total check | None significant | SEC-09 |
| TH-05 | **Inventory race:** overselling, double restoration | Conditional updates, order lock, unique movement per order line | Someone can hold stock for 30 minutes by placing unpaid orders; limited by authentication and the order rate limit, not eliminated | SEC-10 |
| TH-06 | **Coupon abuse:** guessing codes, exceeding limits, reuse | Rate-limited quotes, atomic redemption, release exactly once | **No per-customer limit (approved):** one customer can use a code repeatedly up to its total limit, and can consume the limit with unpaid orders until they expire | SEC-11 |
| TH-07 | **Payment replay and forgery** | HMAC over raw body, 5-minute window, unique event id, amount check, state rules | Anyone holding the shared secret can forge payments; it lives only in server configuration | SEC-12, SEC-13 |
| TH-08 | **Simulator misuse:** a customer "pays" for free | This is the intended sandbox behaviour; no goods or money are real. The simulator is a configuration switch and must be off in any non-demo deployment | By design in a demo | SEC-14 |
| TH-09 | **Malicious upload:** script disguised as an image, decompression bomb, path traversal | Admin only; signature check; size and pixel limits; re-encoding; random name; fixed content type | A flaw in the image library; keep it updated | SEC-15, SEC-16 |
| TH-10 | **Secret exposure:** keys in Git, logs or responses | User secrets and environment variables, no defaults, `.gitignore` first, scanning, redaction | A developer pasting a secret into a file that is then committed | SEC-17 |
| TH-11 | **Sensitive data leakage:** other customers' data, verbose errors, logs | Response records per audience, generic errors, logs without personal data, `no-store` on private responses | Database backups contain personal data and need the same care. Images of draft products are public to anyone who knows their random file name | SEC-18 |
| TH-12 | **XSS and CSRF** | Angular escaping, CSP without inline script, header and origin check on cookie endpoints | `style-src 'unsafe-inline'` permits style injection | SEC-19, SEC-20 |
| TH-13 | **Denial of service** | Rate limits, page-size caps, body limits, query indexes | A single instance cannot absorb a real attack; out of scope | SEC-02 |
| TH-14 | **Vulnerable or relicensed dependency** | Pinned versions, audits in the gates, licence check | Angular 21 security support ends June 2027 | SEC-21 |
| TH-15 | **Public demo abuse:** visitors changing demo data or entering real data | Daily reset, isolated environment, banner, no outbound e-mail ([policy](../database/SEED_DATA_PLAN.md#public-demo-reset-and-isolation-policy-for-a-later-phase)) | Offensive content may be visible until the next reset | Phase 06 |
