# Technology Stack and Compatibility

Stack approved as ARCH-001 (DEC-028), **amended by DEC-040: PrimeNG is superseded by Bootstrap** ([ADR-010](adr/ADR-010-ui-foundation-bootstrap.md)). Versions were checked on **2026-12-11** against the npm registry and NuGet, then installed and built in Stage 01 ([installed versions](../reports/STAGE_01_FOUNDATION_REPORT.md)).

## Frontend

| Package | Pinned version | Declared requirement | Result | Licence |
|---|---|---|---|---|
| Node.js | 24.8.0 (installed) | Angular 21: `^20.19 \|\| ^22.12 \|\| ^24.0` | OK | - |
| `@angular/core` and framework packages | 21.2.27 | rxjs 6.5+ or 7.4+ | OK | MIT |
| `@angular/cli`, `@angular/build` | 21.2.33 | Node as above | OK | MIT |
| TypeScript | 5.9.3 | `>=5.9 <6.0` | OK. Do **not** take TypeScript 6 or 7 | Apache-2.0 |
| rxjs | 7.8.2 | | OK | Apache-2.0 |
| `@angular/localize` | 21.2.27 | Required by ng-bootstrap | OK | MIT |
| `bootstrap` | **5.3.9** | `@popperjs/core ^2.11.8` | OK | MIT |
| `@ng-bootstrap/ng-bootstrap` | **20.0.0** | Angular `^21.0.0`, popper `^2.11.8`. 21.x is for Angular 22 | OK. **Not 21.x** | MIT |
| `@popperjs/core` | 2.11.8 | | OK | MIT |
| `bootstrap-icons` | 1.13.2 | | OK | MIT |
| `rtlcss` (build time) | 4.4.0 | Produces the right-to-left Bootstrap stylesheet | OK | MIT |
| `@ngx-translate/core` | 17.0.0 | Angular `>=16` | OK (18.1.0 also compatible). A small own loader reads one file per feature | MIT |
| `sass` (build time) | 1.109.0 | | OK | MIT |
| `eslint` | 9.39.5 | | OK | MIT |
| `vitest` | 4.1.12 | `@angular/build` requires `vitest ^4.0.8` | OK. **Not 5.x** | MIT |
| `jsdom` | **29.1.1** | `^20.19 \|\| ^22.13 \|\| >=24` | OK. 31.x needs Node 24.15+ and would fail here | MIT |
| `@playwright/test` | 1.66.0 | Node `>=20` | OK | Apache-2.0 |
| `@axe-core/playwright` | 4.14.1 | Node `>=22.12` | OK | MPL-2.0 |
| `angular-eslint` | 21.4.0 | Angular CLI `>=21 <22` | OK | MIT |

## Backend

| Package | Version | Target | Licence |
|---|---|---|---|
| .NET SDK | 10.0.300 installed (latest patch 10.0.405) | LTS until 2028-11-14 | MIT |
| ASP.NET Core runtime | 10.0.12 installed (latest 10.0.16) | | MIT |
| `Microsoft.EntityFrameworkCore.SqlServer`, `.Design`, `dotnet-ef` | 10.0.16 | net10.0 | MIT |
| `Microsoft.AspNetCore.Identity.EntityFrameworkCore` | 10.0.16 | net10.0 | MIT |
| `Microsoft.AspNetCore.Authentication.JwtBearer` (Stage 02) | 10.0.16 | net10.0 | MIT |
| `Microsoft.AspNetCore.OpenApi` (emits OpenAPI 3.1) | 10.0.16 | net10.0 | MIT |
| `SkiaSharp` (image decoding and re-encoding; added with image upload) | 4.159.0 | net10.0 | MIT |
| `Microsoft.AspNetCore.Mvc.Testing` | 10.0.16 | net10.0 | MIT |
| `Microsoft.Extensions.TimeProvider.Testing` (added when first needed) | latest 10.x | net10.0 | MIT |
| `xunit.v3`, on Microsoft.Testing.Platform | 4.0.4 | net8.0+ | Apache-2.0 |
| SQL Server | 2022 Developer (16.0.1000.6, installed) | Supported by the EF Core 10 provider; compatibility level 160 | Developer edition, free for non-production |

Version 11 of the Microsoft packages exists. **It is not used**: the approved major is 10.

## Deliberately not used

| Not used | Why |
|---|---|
| MediatR or another mediator | Handlers are called directly; a bus adds indirection only. |
| AutoMapper | Mapping is short and explicit. |
| FluentValidation | Controller model validation plus domain rules cover the need. |
| Serilog | Built-in `ILogger` with the JSON console formatter is enough. |
| NgRx | No state is complex enough ([FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md#state)). |
| Tailwind, Angular Material, Angular CDK | Not approved (DEC-040). |
| PrimeNG, PrimeUI, PrimeIcons, PrimeFlex | **Prohibited** (DEC-040). |
| Bootstrap's JavaScript bundle, jQuery | ng-bootstrap provides the behaviour. |
| MailKit, a mail server | Development delivery writes `.eml` files to a folder. |
| Redis, message broker, Docker | One instance, one database; Docker is not installed. |

## Compatibility risks

| # | Risk | Effect | Handling |
|---|---|---|---|
| R1 | ng-bootstrap releases track Angular majors, one release per major. | A bug may wait for the next major. | Pin 20.0.0; use it only for behaviour, keep the look in our SCSS. |
| R2 | **Angular 21 left active support on 2026-06-03; LTS ends June 2027.** Angular 22 is current. | About six months of security fixes remain. | Keep 21 as approved. Revisit before a long-lived public demo. |
| R3 | Bootstrap 5.3 still uses Sass `@import`, which Dart Sass deprecates. | Warnings now; breakage with Dart Sass 3. | Deprecation warnings are silenced only for the Bootstrap compile step; `sass` stays on 1.x. |
| R4 | Installed .NET patch level is behind (runtime 10.0.12, latest 10.0.16). | Missing security fixes. | Not updated in Stage 01 (system-wide change). Owner action. |
| R5 | `xunit.v3` 4.x is a recent major. | Tooling surprises. | `dotnet test` works with the Microsoft.Testing.Platform opt-in in `global.json`. Discovery in Visual Studio not checked. |
| R6 | Global Angular CLI is 19.0.2. | `ng new` would create an Angular 19 project. | Create with `npx @angular/cli@21`; use the project-local CLI afterwards. |
| R7 | Right-to-left behaviour of each ng-bootstrap component is not automatic. | Mirroring defects. | Check each component in Arabic and Hebrew when first used. Dropdown and modal checked in Stage 01. |
| R8 | npm 11.2.0 fails to resolve this dependency tree (`edgesOut` error). | `npm install <package>` fails; `npm ci` works. | Change dependencies with `npx npm@11.6.2`. No force flags. |

## Sources

- https://angular.dev/reference/versions and https://angular.dev/reference/releases (read from the `angular/angular` repository)
- https://registry.npmjs.org/ package metadata: versions, `engines`, `peerDependencies`, `license`
- https://api.nuget.org/ package metadata: versions, target frameworks, licence expressions
- https://github.com/dotnet/core release index: .NET 10 support dates and latest patch
