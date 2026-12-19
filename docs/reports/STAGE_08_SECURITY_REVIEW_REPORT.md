# Stage 08 Security Review Report

Scope: the nine new routes, the customer deactivation, the settings document, the activity log and the pages that use them. Reviewed by reading the code and by tests (see the [test report](STAGE_08_TEST_REPORT.md)). This is the builder's review, not an independent one.

## Controls and how each was checked

| Control | Evidence |
|---|---|
| Every route is Admin-only. Anonymous gets 401, a customer 403. | Theory over all nine routes in `AuthorizationTests` and `SettingsAndActivityTests`; browser test: a customer is kept out of `/admin`. |
| Responses of the Admin area are `no-store`. | The controllers derive from `AdminControllerBase`; asserted on the GETs. |
| No secret, token, hash, security stamp or password field in any response. | The response types have no such member (read); a test searches the customer body for the hash, stamps, tokens and sessions of a real user; the settings and activity bodies were checked by reading their types; reconciliation rule R16c finds no `password`, `token` or `hash` in stored audit details. |
| Deactivation is complete and safe. | One transaction under the user lock; sessions revoked (reason `Deactivated`); new security stamp; sign-in, refresh and order placement refused afterwards (tests and E2E); idempotent; reconciliation R15 to R15c: flag and time agree, no open session for a deactivated user, no deactivated Admin. |
| An Admin cannot be deactivated or reactivated through these routes (D8). | The service finds Customer-role users only; an Admin id answers 404 like an unknown one, so Admin ids cannot be probed. Tested. |
| Every state change is audited, with the actor. | `customer.deactivated`, `customer.reactivated`, `settings.updated` (changed fields only: old and new value). Customer audit rows carry the id and no details. |
| Input is validated on the server. | Settings ranges and scales checked in code, not only by the database `CHECK` (D8-01 shows why); text is trimmed; lengths are bounded; paging and filter values are allow-listed; `days` accepts only 7 or 30. |
| No lost updates in settings. | `rowVersion` on the whole document; a stale write answers 409 `concurrency_conflict`. |
| No injection. | Entity Framework queries with parameters; search text is used in `LIKE` through the provider; no dynamic SQL in the product code. |
| No script injection in the pages. | Angular escapes all text; activity details are shown as plain text from a fixed summary (`detailsText`), never as markup; unknown action codes fall back to the raw code as text. |
| The activity log cannot be written through the API and holds no customer actions. | No write route (POST, PUT and DELETE are refused); the query is limited to Admin and System actors. |
| Privacy. | The customer list and detail show name, e-mail, phone, language, join date and order count to administrators only. No addresses beyond what the order page already shows. The activity log shows the administrator's display name. |

## Findings

None Blocking, High or Medium.

**Observations (no change made):**

- **SEC8-01 (Low, by design).** The customer list exposes e-mail and phone to every administrator. There are no finer permissions (out of scope by owner decision); administrator accounts are few and trusted.
- **SEC8-02 (Low).** A deactivated customer's access token stays valid until it expires (a few minutes), as with any signed token; the refresh path and all later checks that read the user are refused at once. Unchanged from the Stage 02 design.
- **SEC8-03 (Info).** Search by e-mail is a substring match and costs a scan at 2,000 customers (p95 107 ms). Acceptable; an index decision belongs with PF-004.

Carried over unchanged: SE-001, PF-001 to PF-003, the single `mergeKey` limit, the deferred real-device, non-Chromium and screen-reader tests, native Arabic and Hebrew review, the admin product-options `[null]` observation, and the Stage 07 non-blocking observations (SEC7-01 and the following).
