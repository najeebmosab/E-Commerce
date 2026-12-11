# Environment Audit

Read-only, 2026-12-10. Nothing was installed, upgraded, started, stopped or configured. No database connection was opened.

## Machine

| Item | Found |
|---|---|
| OS | Windows 11 Home, build 26200 |
| CPU | Intel Core i5-8250U, 8 logical processors |
| Memory | 7.9 GB total, **1.7 GB free** at the start of the audit |
| Disk C: | 88.5 GB free |

## Tools

| Tool | Version | Needed | Status |
|---|---|---|---|
| Node.js | 24.8.0 | Yes | OK |
| npm | 11.2.0 | Yes | OK |
| Angular CLI (global) | 19.0.2 | 21 | Do not use the global one; run `npx @angular/cli@21` |
| .NET SDK | 10.0.300 | 10 | OK; update to the latest patch recommended |
| .NET runtimes | ASP.NET Core 10.0.8, 10.0.12 | 10 | As above |
| `dotnet-ef` (global) | 10.0.8 | 10 | The project pins its own in a tool manifest |
| SQL Server | Two instances, both 2022 Developer 16.0.1000.6: `MSSQLSERVER` (running), `MSSQLSERVER01` (running) | 2022 | Available. The build number is the original release, with no cumulative update |
| SQL Server LocalDB | `MSSQLLocalDB` (SQL 2019 tools) | No | Present |
| `sqlcmd` | 16.0 | Helpful | Present |
| Git | 2.47.0 | Yes | OK. No repository initialised |
| GitHub CLI | Not found | Phase 06 only | Optional |
| Docker | Not found | No | The design does not need it |
| Visual Studio | Community 2026 (18.6) | Optional | Present; provides the T-SQL parser used to check `schema.sql` |
| VS Code | 1.146.0 | Optional | Present |
| Python | 3.12.6 | Design scripts only | OK |
| Playwright browsers | Chromium | For E2E | Chromium only; Firefox and WebKit are not installed |

## Recommendations before Stage 01 (owner actions)

1. Install the latest .NET 10 SDK patch and the latest SQL Server 2022 cumulative update.
2. Choose which SQL Server instance development uses (the default instance `MSSQLSERVER` is assumed). Existing databases are not touched; the project creates its own.
3. Close unused applications during builds and tests. With 8 GB of memory, SQL Server, the Angular dev server, the API and a browser together are tight; consider capping SQL Server's maximum memory (for example 1.5 GB). This is a machine setting, so it is the owner's choice.

## Not checked

SQL Server configuration, logins and existing databases (that would require connecting); the HTTPS development certificate; antivirus or firewall effects.
