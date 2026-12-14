# Demo catalog

141 more products for the demo shop, on top of the nine of `seed-demo`. All names, brands and texts are invented.

## Use

```powershell
node tools/demo-catalog/build.mjs                 # data and pictures, about 15 minutes; safe to run again
cd backend                                        # stop a running API first
dotnet run --project src/ECommerce.Api -- expand-demo --dry-run
dotnet run --project src/ECommerce.Api -- expand-demo
node ../tools/demo-catalog/check-api.mjs          # with the API running
sqlcmd -S . -E -C -d ECommerce_Dev -W -h -1 -i ../tools/demo-catalog/verify.sql
```

## Corrections to loaded pictures

`build.mjs --repair` renders corrected pictures into `App_Data/demo-repair/`; `repair-demo-pictures --dry-run`, then without it, applies them, and `--rollback` puts the earlier ones back. It needs the earlier output, changes only the products in the manifest and deletes no earlier file. Applying it to `ECommerce_Dev` needs the owner's approval ([report](../../docs/reports/STAGE_04_CORRECTIONS_REPORT.md)).

## What the load does

`expand-demo` only adds. It uses the same services, rules and upload checks as the administration screens, refuses to run in Production, and writes its changes to the audit log as the system. Categories and brands with the same English name are reused. A product whose English name exists is left alone, unless the command started it and was interrupted: `checkpoint-<database>.json` beside the manifest records that.

Output is in `backend/src/ECommerce.Api/App_Data/demo-expansion/`, not in Git.

## Picture sources and licence

Every picture is **original artwork drawn by the code in this folder** (`engine.mjs`, `shapes.mjs`), adapted from the design prototype's own renderer. There are no photographs, downloaded files, fonts, textures or third-party models, so no third-party licence or attribution applies. They are 3D illustrations in a studio style, not photographs.
