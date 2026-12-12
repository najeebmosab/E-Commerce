# Stage 04 Dependency Review

Date: 2026-12-12. **Nothing was installed and no project file changed.** For the [Stage 04 plan](STAGE_04_PLAN.md).

**How it was checked:** NuGet and npm registry metadata; OSV and the NuGet advisory data; SkiaSharp's GitHub releases; package files downloaded to a temporary folder outside the project and listed, not run; the npm tree resolved on a copy of the two package files (`--package-lock-only`). **Not checked:** no restore, build or test with these packages, and no run on Linux.

## Recommendation

| Package | Version | Released | Licence | Used by | Ships to production |
|---|---|---|---|---|---|
| `SkiaSharp` | 4.159.0 | 2026-12-02 | MIT | `ECommerce.Infrastructure` | Yes |
| `SkiaSharp.NativeAssets.Linux.NoDependencies` | 4.159.0 | 2026-12-02 | MIT | `ECommerce.Infrastructure` | Yes (Linux) |
| `coverlet.MTP` | 10.1.1 | 2026-11-15 | MIT | The two test projects | No |
| `@vitest/coverage-v8` | 4.1.12 (exact) | 2026-10-15 | MIT | `frontend`, development | No |

Sources: `api.nuget.org` and `registry.npmjs.org`. Projects: [mono/SkiaSharp](https://github.com/mono/SkiaSharp), [coverlet-coverage/coverlet](https://github.com/coverlet-coverage/coverlet), [vitest-dev/vitest](https://github.com/vitest-dev/vitest).

**Advisories:** none found for any of the recommended versions. SkiaSharp up to 2.88.5 had high-severity advisories.

## SkiaSharp

| Subject | Finding |
|---|---|
| Purpose | Decode, resize and re-encode uploaded images; already named in the [approved stack](../architecture/TECHNOLOGY_STACK.md) |
| Transitive | `SkiaSharp.NativeAssets.Win32` and `.macOS` 4.159.0. **Linux is not included** and needs the fourth package above |
| Native files | One library per platform: about 13 MB (win-x64), 12 MB (linux-x64); glibc and musl builds. `NoDependencies` needs no system libraries; we draw no text |
| Windows and Linux | Both. Publish for one runtime, or the output carries every platform |
| Security | **Releases before the early-December fixes could terminate the process on Windows x64 while decoding a malformed JPEG.** 4.159.0 includes the fix. Step 5 tests malformed files |
| Bundled libraries | libpng 1.6.59, zlib 1.4, Expat 2.11.0, Brotli 1.2.1 (stated in the release), plus libjpeg-turbo, libwebp, FreeType, ICU, HarfBuzz, ANGLE, DNG SDK. Their advisories do not appear in NuGet audits, so updates matter |
| Licences | The package is MIT. The bundled libraries carry their own: several are outside the [allowed list](../testing/QUALITY_GATES.md#security) (FreeType Licence, chosen over its GPL alternative; IJG; libpng; zlib; ICU; Adobe's DNG SDK licence). **Needs owner approval and notices** |
| Maintenance | Very active: twelve 4.x minor lines from June to December 2026. No security policy file or repository advisories. Pin exactly and recheck the newest patch on the day of installation |
| Alternatives | Not recommended: ImageSharp (licence not on the allowed list); Magick.NET (much larger); libvips bindings (LGPL) |

## Backend coverage

**Use `coverlet.MTP`, not `coverlet.collector`.** The solution runs on Microsoft.Testing.Platform (`global.json`); the collector only works with the older VSTest runner.

| Subject | Finding |
|---|---|
| Compatibility | Needs Testing Platform 2.5.2 or newer; the lock files have 2.5.3 (from `xunit.v3` 4.0.4); targets .NET 10 |
| Transitive | `Microsoft.Extensions.Configuration`, `.Json` and `.DependencyInjection` 10.0.14 or newer. The solution pins `DependencyInjection.Abstractions` 10.0.12, so restore may require the 10.0.16 patch already listed as optional work. The package also bundles Mono.Cecil (MIT) |
| Impact | Test projects only |
| Alternative | `Microsoft.Testing.Extensions.CodeCoverage` works too, but has a Microsoft licence that is not on the allowed list |

## Frontend coverage

| Subject | Finding |
|---|---|
| Version | Must equal Vitest's: 4.1.12. The newest (5.x) needs Vitest 5 |
| Compatibility | Angular 21's test builder supports `npm test -- --coverage` with it |
| Transitive | Nine new development packages in all: MIT, and BSD-3-Clause for two `istanbul` packages |
| Audit | Unchanged by adding it: 1 high ([SE-001](../security/SECURITY_EXCEPTIONS.md)) and 17 moderate, before and after |
| Note | npm 11.2.0 on this machine cannot install: use `npx npm@11.6.2 install`. The resolved lock file also **dropped two entries** (`@emnapi/core`, `@emnapi/runtime`); review that difference before committing, and check `npm ci` |
| Native files | None |

## When installing (after approval)

1. Exact versions, central package file and lock files; review every lock-file change.
2. `dotnet list package --vulnerable --include-transitive`, `npm audit`, then build and all tests.
3. Confirm the native file is in a Windows publish and a linux-x64 publish.
4. Add the licences to [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md).
