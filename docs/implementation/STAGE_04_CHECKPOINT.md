# Stage 04 Implementation Checkpoint

Stage 04, catalog management (DEC-064 to DEC-068). Updated after each step. **Stage 04 is not closed**; closing it needs the owner's approval.

## Steps

| Step | State | Commit | Checks at that commit |
|---|---|---|---|
| 0 Preparation | Done | (this commit) | Build 0 warnings; backend 142/142, also with coverage; unit 165/165; NuGet audit: none; npm audit unchanged (18: SE-001 and 17 moderate) |

The browser suite was not repeated in step 0: it adds no user-visible change. It runs with step 1.

## Notes

- `Microsoft.Extensions.DependencyInjection.Abstractions` stayed at 10.0.12: restore did not need 10.0.16.
- Adding the npm package with npm 11.6.2 dropped two optional entries (`@emnapi/core`, `@emnapi/runtime`) from the lock file; they were put back, so the change only adds.
- Coverage instrumentation adds a `netstandard` reference to the Domain assembly; the architecture test accepts that base library facade.
