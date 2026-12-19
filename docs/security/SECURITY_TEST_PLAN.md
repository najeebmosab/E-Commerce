# Security Test Plan

Automated unless marked manual. Integration tests run the real API against SQL Server. Inventory of the actual tests, checked in Stage 09: SEC-01 to SEC-16 and SEC-20 exist as automated tests (see the table in the [Stage 09 security report](../reports/STAGE_09_SECURITY_REVIEW_REPORT.md)); SEC-17, 18, 19 (headers part), 21, 22 and 23 are Stage 09 checks. A write-endpoint fuzz test (AC-NFR-05) was added in Stage 09.

| ID | Test | Expected | Stage |
|---|---|---|---|
| SEC-01 | Five wrong passwords; one minute later (past the rate-limit window) the right one; again after 15 minutes | `invalid_credentials` while locked, even with the right password; then success | 02 |
| SEC-02 | Exceed each rate limit | `429` with `Retry-After` | 02, 07 |
| SEC-03 | Inspect cookie, storage and responses after sign-in | Cookie is HttpOnly, Secure, SameSite=Strict, scoped path; no token in web storage | 02 |
| SEC-04 | Reuse a rotated refresh token after 10 s; and within 10 s | Session revoked; respectively `409` with nothing issued | 02 |
| SEC-05 | Use an access token after sign-out, password reset and deactivation | `401` on the next request | 02, 08 |
| SEC-06 | **Matrix test:** call every endpoint as anonymous, Customer and Admin | Exactly the results in the authorization matrix; a new endpoint missing from the test fails it | 02 onward |
| SEC-07 | Customer A requests B's order, invoice, address, payment session; tries to cancel and pay | `404`, nothing changed | 06, 07 |
| SEC-08 | Send `role`, `customerId`, `status`, `price` in request bodies | Rejected; no effect | 02, 07 |
| SEC-09 | Tampered `expectedTotal`, including 0 | `total_changed`; no order | 07 |
| SEC-10 | 10 parallel orders for 1 item; parallel cancel and expiry | One order; stock restored once | 07 |
| SEC-11 | Parallel use of a coupon's last redemption | One succeeds; count never exceeds limit | 07 |
| SEC-12 | Notification with bad signature, old timestamp, altered body | `401`; no change | 07 |
| SEC-13 | Replay a valid notification; wrong amount | Acknowledged without effect; `AmountMismatch`, no change | 07 |
| SEC-14 | Simulator disabled by configuration | Endpoint returns `404` | 07 |
| SEC-15 | Upload a renamed script, SVG, oversized file, 30-megapixel image | Rejected with the right code | 04 |
| SEC-16 | Upload with `../` in the file name; request `/media/` with traversal strings | Name ignored; `404` | 04 |
| SEC-17 | Secret scan of the repository; start without a signing key | No findings; startup fails | 01, 09 |
| SEC-18 | Search logs and error responses after a full test run for passwords, tokens, e-mails, stack traces | None | 09 |
| SEC-19 | Product name and address containing `<script>` shown in UI and e-mail; check response headers | Rendered as text; CSP and headers present | 04, 09 |
| SEC-20 | Refresh and sign-out without `X-CSRF`, or with a foreign `Origin` | `403 csrf_rejected` | 02 |
| SEC-21 | `npm audit`, `dotnet list package --vulnerable`, licence check | No high or critical findings outside a recorded [exception](SECURITY_EXCEPTIONS.md); no PrimeNG or PrimeUI package | every stage |
| SEC-22 | Manual OWASP Top 10 checklist review (AC-NFR-07) | No unresolved high or critical finding | 09 |
| SEC-23 | Runtime database login attempts to alter schema or delete audit rows | Permission denied | 09 |
