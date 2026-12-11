# Design check for openapi.yaml using only tools already on the machine:
#   1. Microsoft.OpenApi (from the local NuGet cache) parses it as OpenAPI 3.1 and runs its validation rules.
#   2. Python's jsonschema checks every component schema against JSON Schema 2020-12 and resolves every $ref.
$ErrorActionPreference = 'Stop'
$spec = (Resolve-Path (Join-Path $PSScriptRoot '..\openapi.yaml')).Path
$json = Join-Path ([IO.Path]::GetTempPath()) 'ecommerc-openapi.json'

$py = @'
import json, re, sys, yaml, jsonschema
doc = yaml.safe_load(open(sys.argv[1], encoding="utf-8"))
json.dump(doc, open(sys.argv[2], "w", encoding="utf-8"))
schemas = doc["components"]["schemas"]
for name, schema in schemas.items():
    jsonschema.Draft202012Validator.check_schema(schema)
refs = re.findall(r'"\$ref": "#/components/schemas/(\w+)"', json.dumps(doc))
missing = sorted({r for r in refs if r not in schemas})
ops = [(p, m, o) for p, item in doc["paths"].items() for m, o in item.items()]
for p, m, o in ops:
    declared = {x["name"] for x in o.get("parameters", []) if x["in"] == "path"}
    assert declared == set(re.findall(r"\{(\w+)\}", p)), f"path parameters differ: {m} {p}"
assert len({o["operationId"] for _, _, o in ops}) == len(ops), "operationId not unique"
print(f"JSON Schema: {len(schemas)} schemas valid, {len(refs)} references, {len(missing)} unresolved; {len(ops)} operations")
sys.exit(1 if missing else 0)
'@
$py | python - $spec $json
if ($LASTEXITCODE) { throw 'schema check failed' }

$lib = Join-Path $env:USERPROFILE '.nuget\packages\microsoft.openapi'
$dll = Get-ChildItem $lib -Recurse -Filter Microsoft.OpenApi.dll -ErrorAction SilentlyContinue | Where-Object FullName -match 'net8\.0' | Select-Object -Last 1
if (-not $dll) { Write-Warning 'Microsoft.OpenApi is not in the NuGet cache; OpenAPI rules were not run.'; exit 0 }
Add-Type -Path $dll.FullName
$result = [Microsoft.OpenApi.OpenApiDocument]::Parse((Get-Content $json -Raw), 'json')
Remove-Item $json
$d = $result.Diagnostic
"Microsoft.OpenApi $($dll.FullName.Split('\')[-4]): spec $($d.SpecificationVersion), errors $($d.Errors.Count), warnings $($d.Warnings.Count)"
$d.Errors | ForEach-Object { "ERROR $($_.Pointer): $($_.Message)" }
$d.Warnings | ForEach-Object { "WARN $($_.Pointer): $($_.Message)" }
if ($d.Errors.Count) { exit 1 }
