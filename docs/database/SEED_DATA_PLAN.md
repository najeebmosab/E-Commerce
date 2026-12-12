# Seed Data Plan

Four separate kinds of data. Only the first is ever applied automatically.

## 1. Reference data (every environment)

Idempotent seeder, run by an explicit command.

| Data | Value |
|---|---|
| Roles | `Admin`, `Customer` |
| `StoreSettings` row | Placeholder store details; low stock 5; delivery fee 30.00; free over 300.00; tax 18; all notifications on |

## 2. First administrator (OQ-12, DEC-037)

- Command: `dotnet run --project ECommerce.Api -- seed-admin`.
- Reads `Bootstrap:AdminEmail` and `Bootstrap:AdminPassword` from user secrets or environment variables. **No default values exist**; if either is missing, the command fails.
- Creates the account only if no Admin exists. It never resets an existing password.
- The password must meet the admin policy (at least 12 characters). It is never logged.

## 3. Demo data (Development and Demo only)

- Command `seed-demo`; refuses to run when the environment is Production.
- Invented content matching the design prototype: 10 categories in two levels, 5 brands, 9 products (one with two options and six variants, one draft, one archived), 6 coupons in each status, about 9 customers with `@example.com` addresses, and about 30 orders covering every order and payment status.
- Built so far (Stage 04): the catalog part. It needs no account; its changes are recorded as made by the system. Coupons, customers and orders follow in their stages.
- Orders are created **through the application's own use cases** with a controlled clock, so stock, movements, history and totals are consistent by construction.
- Product images are the project's own placeholder renders. Nothing comes from the legacy project.
- Demo account passwords come from configuration, like the admin's.

## 4. Test and performance data

- Integration tests build exactly what each test needs through small builders; the database is reset between tests.
- Performance dataset ([QUALITY_GATES.md](../testing/QUALITY_GATES.md)): a deterministic generator with a fixed random seed producing 500 products, 1,500 variants, 200 customers and 2,000 orders.

## Public demo reset and isolation (policy for a later phase)

Not deployed in any current phase; recorded so the application is built for it.

- The demo has its own database, secrets, signing keys and upload folder. It shares nothing with development.
- A scheduled job restores the database and upload folder to the seeded state every 24 hours and revokes all sessions.
- Outbound e-mail stays disabled; messages are written to the demo's mail folder only.
- A visible banner says that data is fictitious and reset daily, and asks visitors not to enter real personal information.
- If a demo admin is offered, it cannot change its own password or e-mail (a `Demo:Enabled` server flag), so one visitor cannot lock out the next. Uploads keep the same validation and are capped in number.
- Offering a public demo admin is confirmed by the owner before Phase 06.
