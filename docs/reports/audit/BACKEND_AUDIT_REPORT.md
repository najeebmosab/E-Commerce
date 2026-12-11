# Backend Audit

2026-12-11, final code revision `7c10126`. .NET SDK 10.0.300.

## Verdict: PASS

## Commands and Results

| Command (in `backend/`) | Result |
|---|---|
| `dotnet restore ECommerce.sln --locked-mode` | OK |
| `dotnet build ECommerce.sln -c Debug -m:1` | 0 warnings, 0 errors |
| `dotnet build ECommerce.sln -c Release -m:1` | 0 warnings, 0 errors |
| `dotnet test --solution ECommerce.sln --max-parallel-test-modules 1` | 142/142 (135 before the audit) |
| The two concurrency tests, 20 consecutive runs | 20/20 |
| `dotnet list ECommerce.sln package --vulnerable --include-transitive` | none in 6 projects |
| `dotnet list ... package --deprecated` | none |

## Source Review

About 3,500 lines outside migrations.

- **Boundaries:** Domain, Application, Infrastructure and Api keep their dependency direction; an architecture test enforces it.
- **API:** thin controllers, request types that carry only what a caller may set, Problem Details errors with stable codes. The implemented endpoints match `docs/api/openapi.yaml` (paths, request fields, response fields). 413 and 415 are possible but not listed there.
- **Async:** no `.Wait()` or blocking `GetResult()` calls.
- **Data access:** no raw SQL outside migrations.
- **Security:** see [the security audit](SECURITY_AUDIT_REPORT.md).

Corrected: D-001, D-002, D-003 ([register](DEFECT_REGISTER.md)). No architectural change.

## Dependencies

NuGet: 97 packages, 86 MIT, 9 Apache-2.0, 2 under Microsoft terms (`Microsoft.Data.SqlClient.SNI.runtime` 6.0.3, `Microsoft.Identity.Client.NativeInterop` 0.20.6). Newer major versions (11.x) exist and were not taken. One patch is available and was not applied: `Microsoft.Extensions.DependencyInjection.Abstractions` 10.0.12 → 10.0.16.

## Gaps

Line coverage was not measured: no coverage package is installed.
