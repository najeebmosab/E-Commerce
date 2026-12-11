# API Architecture

REST over HTTPS, JSON, one ASP.NET Core application. Endpoints: [API_ENDPOINTS.md](API_ENDPOINTS.md). Contract: [openapi.yaml](openapi.yaml). Errors: [API_ERROR_CONTRACT.md](API_ERROR_CONTRACT.md). Status: design. Implemented so far: `/health`, `/auth/*`, `/me` and `/me/password`; the running API documents itself separately (development only).

## Conventions

| Topic | Rule |
|---|---|
| Base path and versioning | `/api/v1`. One version. A breaking change would add `/api/v2` beside it; adding fields is not breaking. No versioning library. |
| Resource names | Plural nouns, kebab-case: `/orders`, `/payment-attempts`. Actions that are state changes are sub-resources with `POST`: `/orders/{n}/cancel`. |
| Scopes | Public: no prefix. The caller's own data: `/me`, `/cart`, `/orders`. Administration: everything under `/admin`, protected by one policy on a common admin base controller. |
| Identifiers | Orders by `orderNumber`, products by `slug` on the storefront, otherwise numeric id. |
| Methods | `GET` safe; `POST` create or act; `PUT` replace (idempotent); `DELETE` remove (idempotent). No `PATCH`. |
| Success | 200 read or update, 201 created, 202 accepted, 204 no body. |
| JSON | camelCase; enums as strings; money as numbers with two decimals, always ILS; unknown request fields rejected. |
| Time | UTC, ISO 8601 with `Z`. Query dates are `yyyy-MM-dd` in the store time zone. |
| Language | `Accept-Language: en`, `ar` or `he` selects catalog text; missing translations fall back to English. Admin endpoints return all three. |
| Pagination | `page` (from 1), `pageSize` (default 20, capped). Response: `items`, `page`, `pageSize`, `totalItems`, `totalPages`. |
| Sorting and filtering | Named query parameters with a fixed list of sort values. No client-supplied expressions. |
| Concurrency | Admin resources carry `rowVersion`; send it back on update. Mismatch → `409 concurrency_conflict`. |
| Idempotency | `Idempotency-Key` header (UUID) on placing an order and starting a payment; body keys for cart merge and stock adjustment; natural keys elsewhere. |
| Correlation | `X-Correlation-Id` accepted if it is 8–64 safe characters, else generated; echoed, logged, and used as `traceId`. |
| Caching | Public catalog: `Cache-Control: no-cache` with `ETag`. Authenticated responses: `no-store`. Images: immutable, one year. |
| Size limits | JSON body 64 KB; image upload 5 MB. |

## Authentication

`Authorization: Bearer <access token>`. The refresh token is an HttpOnly cookie sent only to `/api/v1/auth`. Details: [AUTHENTICATION_FLOWS.md](../security/AUTHENTICATION_FLOWS.md). Who may call what: [AUTHORIZATION_MATRIX.md](../security/AUTHORIZATION_MATRIX.md).

## Notifications

There is no notification inbox in the approved scope. Order e-mails are produced by the server (BR-NTF-01); the only API surface is the on/off switches in `/admin/settings`.

## OpenAPI

- This `openapi.yaml` is the design contract, generated from [tools/api_spec.py](tools/api_spec.py).
- In implementation, ASP.NET Core generates OpenAPI from the code (`Microsoft.AspNetCore.OpenApi`). A contract test compares paths, methods, status codes and schema property names with this file; a difference fails the build until one of them is corrected.
- The Angular client types are written by hand per feature and checked by that same contract. No client generator is added.

## Validation of the contract

Run `python docs/api/tools/make-api-docs.py`, then `docs/api/tools/validate-openapi.ps1`. Result on 2026-12-10: Microsoft.OpenApi 2.3.0 reports 0 errors and 0 warnings; 106 schemas are valid JSON Schema 2020-12 with no unresolved references. No linter such as Spectral is installed, so style rules were not checked.
