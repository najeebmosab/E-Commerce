# Third-Party Notices

Components written by others that this project uses, and what their licences require. Compiled from the lock files and installed packages on 2026-12-11 and updated on 2026-12-12 for Stage 04, and re-verified against the lock files on 2026-12-21 (Phase 06 Gate 2: the 14 runtime dependencies of `frontend/package.json` match this file's versions, the browser bundle's `3rdpartylicenses.txt` lists 12 packages, all in the table below (Bootstrap's own notice is the banner inside its CSS), and every `ECommerce.Api` server package is listed here or in the next section). Update it when dependencies change. This is an engineering record, not legal advice.

The project's own code is under the MIT licence ([LICENSE](LICENSE)).

Intended distribution: a portfolio **source repository** (no third-party packages committed, except the font files) and later a **hosted demonstration**. No installer, container image or binary release is planned.

## What to do when distributing

| Situation | Required |
|---|---|
| Publishing the source repository | Keep this file and the licence folders next to every copy of the fonts. Packages are downloaded by whoever builds; they are not redistributed here |
| Serving the web application | Publish `3rdpartylicenses.txt` (written by the Angular build next to `browser/`) with the site. Keep the Bootstrap banner in the generated CSS and the `fonts-licenses/` folder |
| Distributing server binaries (not planned) | Include the licence texts and copyright lines of the server packages below; keep Apache-2.0 `NOTICE` files; keep the `licenses/` folder of the publish output; meet the Microsoft and SkiaSharp conditions below |

## Shipped to the browser

| Package | Version | Licence |
|---|---|---|
| @angular/common | 21.2.27 | MIT |
| @angular/core | 21.2.27 | MIT |
| @angular/forms | 21.2.27 | MIT |
| @angular/localize | 21.2.27 | MIT |
| @angular/platform-browser | 21.2.27 | MIT |
| @angular/router | 21.2.27 | MIT |
| @ng-bootstrap/ng-bootstrap | 20.0.0 | MIT |
| @ngx-translate/core | 17.0.0 | MIT |
| @popperjs/core | 2.11.8 | MIT |
| bootstrap | 5.3.9 | MIT |
| bootstrap-icons | 1.13.2 | MIT |
| rxjs | 7.8.2 | Apache-2.0 |
| tslib | 2.9.1 | 0BSD |

`rxjs` is Apache-2.0: its licence text travels with it in `3rdpartylicenses.txt`. `tslib` is 0BSD and asks for nothing.

## Fonts

SIL Open Font License 1.1; full texts and copyright lines beside each copy: [application](frontend/public/fonts-licenses/), [final design](docs/design/final/assets/fonts/licenses/), [design concept](docs/design/concepts/concept-b-refined/fonts/licenses/). Alexandria, Bricolage Grotesque, IBM Plex Sans Arabic, IBM Plex Sans Hebrew, Instrument Sans, Rubik. Keep the licence with the fonts, do not sell the fonts on their own, and do not give a modified Plex font the reserved name "Plex".

## Data

The list of common passwords comes from SecLists, MIT, © 2018 Daniel Miessler ([notice](backend/src/ECommerce.Infrastructure/Identity/Resources/common-passwords.LICENSE.txt)).

## Server packages (in the published output)

| Package | Version | Licence | Copyright or author |
|---|---|---|---|
| Azure.Core | 1.50.0 | MIT | © Microsoft Corporation. All rights reserved. |
| Azure.Identity | 1.17.1 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.AspNetCore.Authentication.JwtBearer | 10.0.16 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.AspNetCore.Identity.EntityFrameworkCore | 10.0.16 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.AspNetCore.OpenApi | 10.0.16 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.Bcl.AsyncInterfaces | 8.0.0 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.Bcl.Cryptography | 10.0.16 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.Data.SqlClient | 6.1.8 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.Data.SqlClient.SNI.runtime | 6.0.3 | Microsoft Software License Terms | © Microsoft Corporation. All rights reserved. |
| Microsoft.EntityFrameworkCore | 10.0.16 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.EntityFrameworkCore.Abstractions | 10.0.16 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.EntityFrameworkCore.Relational | 10.0.16 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.EntityFrameworkCore.SqlServer | 10.0.16 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.Identity.Client | 4.84.2 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.Identity.Client.Broker | 4.84.2 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.Identity.Client.Extensions.Msal | 4.78.0 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.IdentityModel.Abstractions | 8.19.2 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.IdentityModel.JsonWebTokens | 8.19.2 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.IdentityModel.Logging | 8.19.2 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.IdentityModel.Protocols | 8.19.2 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.IdentityModel.Protocols.OpenIdConnect | 8.19.2 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.IdentityModel.Tokens | 8.19.2 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.OpenApi | 2.13.0 | MIT | © Microsoft Corporation. All rights reserved. |
| Microsoft.SqlServer.Server | 1.0.0 | MIT | © Microsoft Corporation. All rights reserved. |
| SkiaSharp | 4.159.0 | MIT (bundled libraries: see below) | © Microsoft Corporation. All rights reserved. |
| SkiaSharp.NativeAssets.Linux.NoDependencies | 4.159.0 | MIT (bundled libraries: see below) | © Microsoft Corporation. All rights reserved. |
| SkiaSharp.NativeAssets.macOS | 4.159.0 | MIT (bundled libraries: see below) | © Microsoft Corporation. All rights reserved. |
| SkiaSharp.NativeAssets.Win32 | 4.159.0 | MIT (bundled libraries: see below) | © Microsoft Corporation. All rights reserved. |
| System.ClientModel | 1.8.0 | MIT | © Microsoft Corporation. All rights reserved. |
| System.Configuration.ConfigurationManager | 9.0.21 | MIT | © Microsoft Corporation. All rights reserved. |
| System.IdentityModel.Tokens.Jwt | 8.19.2 | MIT | © Microsoft Corporation. All rights reserved. |
| System.Memory.Data | 8.0.1 | MIT | © Microsoft Corporation. All rights reserved. |
| System.Security.Cryptography.Pkcs | 10.0.13 | MIT | © Microsoft Corporation. All rights reserved. |
| System.Security.Cryptography.ProtectedData | 9.0.21 | MIT | © Microsoft Corporation. All rights reserved. |

### Microsoft Software License Terms

| Package | Terms | How this project meets them |
|---|---|---|
| `Microsoft.Data.SqlClient.SNI.runtime` 6.0.3 (production, Windows) | Object code may be distributed **as part of an application**, never on its own. A distributor must require downstream users to accept terms at least as protective, must **indemnify Microsoft** for claims about the application, and may not use Microsoft trademarks to suggest endorsement. Reverse engineering is not allowed | No binaries are distributed. Hosting the application is use, not distribution. Accept these conditions knowingly before ever shipping binaries |
| `Microsoft.Identity.Client.NativeInterop` 0.20.6 (downloaded by restore, **not in the output**) | Use is allowed; **redistribution is not** (section 3 e) | Excluded from the build and publish output in `ECommerce.Api.csproj`. It serves Microsoft Entra broker sign-in, which the application does not use |

### Libraries inside the SkiaSharp native file

The image library is one native file per platform that contains other projects. Their full texts are in [`backend/src/ECommerce.Api/licenses/skiasharp/`](backend/src/ECommerce.Api/licenses/skiasharp/THIRD-PARTY-NOTICES.txt), copied to the publish output. Accepted by the owner in DEC-064.

| Component | Licence | What redistribution requires |
|---|---|---|
| Skia, ANGLE, etc1, SPIR-V, sfntly | BSD or Apache-2.0 | Keep the copyright and licence text |
| HarfBuzz, Expat, jsoncpp, imgui, gif, piex, libwebp, SDL | MIT-style, BSD, Apache-2.0 or MPL | Keep the copyright and licence text |
| FreeType | FreeType License (chosen over GPL-2.0) | Credit in the documentation: "Portions of this software are copyright © The FreeType Project (www.freetype.org). All rights reserved." |
| libjpeg-turbo | IJG, BSD-3-Clause, zlib | Credit in the documentation: "This software is based in part on the work of the Independent JPEG Group." |
| libpng, zlib | libpng and zlib licences | Do not misrepresent the origin; keep the notice in source copies |
| ICU | Unicode licence | Keep the copyright and permission notice |
| Adobe DNG SDK | DNG SDK License Agreement | "This product includes DNG technology under license by Adobe Systems Incorporated." Include the notices with any distributed copy. **Distributing it in a commercial product means agreeing to indemnify Adobe**; do not use Adobe's trademarks |

Nothing is distributed today: the repository holds no binaries, and hosting the application is use, not distribution. **Before any binary release, the DNG SDK indemnity needs a deliberate decision.**

## Licences outside the standard list (approved by the owner, DEC-054)

The standard list is MIT, Apache-2.0, BSD, ISC, MPL-2.0 and OFL ([quality gates](docs/testing/QUALITY_GATES.md#security)). None of the packages below is sent to the browser except `tslib`.

| Licence | Packages | Used for | Obligation |
|---|---|---|---|
| 0BSD | `tslib@2.9.1` | Shipped to the browser | None |
| CC-BY-4.0 | `caniuse-lite@1.0.30001832` | Browser support data read while building. npm lists it in the runtime tree because `@angular/localize` depends on the compiler tools; it is not in the bundle | Credit the source if the data is shared: caniuse-lite, from caniuse.com by Alexis Deveria and contributors |
| CC-BY-3.0 | `spdx-exceptions@2.5.0` | Development tool data | Credit if shared: SPDX, © Linux Foundation and contributors |
| BlueOak-1.0.0 | `@isaacs/nonrecursive-glob-match@1.1.0`, `chownr@3.0.0`, `glob@13.0.7`, `graceful-fs@4.2.12`, `isexe@4.0.0`, `lru-cache@11.6.0`, `minimatch@10.2.6`, `minimatch@11.0.12`, `minipass-flush@1.0.7`, `minipass@7.1.3`, `path-scurry@2.0.2`, `tar@7.5.24`, `yallist@5.0.0` | Development tools | Anyone given a copy must also get the licence text or a link to it |
| CC0-1.0 | `mdn-data@2.27.1`, `spdx-license-ids@3.0.24` | Development tool data | None |
| MIT-0 | `@csstools/color-helpers@6.1.3`, `@csstools/css-syntax-patches-for-csstree@1.1.17` | Test tools | None |
| Python-2.0 | `argparse@2.0.1` | Development tool | Keep the licence and copyright notice if redistributed |

## Build-time packages (not in the publish output)

Present in `backend/src/ECommerce.Api/packages.lock.json` because `Microsoft.EntityFrameworkCore.Design` is referenced with `PrivateAssets=all`, for the `dotnet ef` migration tooling only. They are not redistributed: `Microsoft.EntityFrameworkCore.Design`, `Microsoft.EntityFrameworkCore.Analyzers`, `Microsoft.Extensions.DependencyModel`, `Microsoft.Build.Framework`, `Microsoft.CodeAnalysis.*`, `Microsoft.VisualStudio.SolutionPersistence`, `Humanizer.Core`, `Mono.TextTemplating`, `Newtonsoft.Json`, `System.CodeDom` and `System.Composition.*`. All are published under permissive licences (MIT or BSD) by their authors; those licences were not individually re-read in this pass. Check their licences again before ever distributing a build that includes them.

`@angular/compiler` 21.2.27 (MIT) is a declared dependency of the frontend but is not part of the browser bundle (the application is compiled ahead of time, and the bundle's `3rdpartylicenses.txt` does not contain it).

## Test tools

`@playwright/test` (Apache-2.0), `@axe-core/playwright` (MPL-2.0), `xunit.v3` (Apache-2.0), `coverlet.MTP` 10.1.1 (MIT), `@vitest/coverage-v8` 4.1.12 (MIT, with two BSD-3-Clause `istanbul` packages). Not distributed.
