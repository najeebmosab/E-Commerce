# Database Audit

2026-12-11. SQL Server 2022 Developer (16.0.1000.6), instance `localhost`.

## Verdict: PASS

`ECommerce_Dev` was only read (including `DBCC CHECKCONSTRAINTS`). Nothing was reset, written or migrated.

## Instance

Two user databases, `ECommerce_Dev` and `ECommerce_Test_E2E`, both owned by the local developer account. Collation `Arabic_CI_AS`, compatibility 160, read-committed snapshot on, recovery model FULL.

## Checks

| Check | Result |
|---|---|
| `pwsh docs/database/tools/validate-schema.ps1` | 0 syntax errors, 0 reference problems; 38 tables, 47 foreign keys, 75 checks |
| `check-parity.py` against `ECommerce_Dev` | 38 tables, 305 columns, 113 keys and indexes, 47 FKs, 75 checks, 2 sequences: **0 differences** |
| Same against `ECommerce_Test_E2E`, freshly built from migrations | **0 differences** |
| `dotnet ef migrations has-pending-model-changes` | none |
| Migration history | one migration, `20261211082340_InitialSchema` |
| Untrusted foreign keys or checks | 0 |
| Tables without a primary key | 0 |
| `DBCC CHECKCONSTRAINTS` on `ECommerce_Dev` | no violations |
| Custom database principals | none |
| Data in `ECommerce_Dev` | 2 roles, 1 settings row, 0 users |
| Sensitive data | password hashes PBKDF2-SHA512 210k; `RefreshTokens.TokenHash` is `binary(32)`; no token stored in clear |

## Reproducibility

The browser tests drop and rebuild `ECommerce_Test_E2E` from the migrations on every run, and the integration tests create and drop their own `ECommerce_Test_<guid>` databases. Ownership and instance were checked before the first run.

## Notes

- The application connects with Windows authentication and full rights. A restricted SQL login is a deployment task (SEC-23).
- Recovery model FULL without log backups will grow the log file over time on this machine. Not changed.
- Under the load test the slowest application statement averaged under 1 ms; one first execution took 136 ms including compilation. The test data set is far smaller than the one in the quality gates.
