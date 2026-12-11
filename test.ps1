#requires -Version 7
<#
.SYNOPSIS
  Builds and tests everything, one step at a time (the development machine has 8 GB of memory).
.DESCRIPTION
  Needs a local SQL Server (integration tests create and drop their own ECommerce_Test_* database)
  and, for the end-to-end tests, the ECommerce_Dev database set up as described in README.md.
.EXAMPLE
  ./test.ps1
  ./test.ps1 -SkipE2E
#>
param([switch]$SkipE2E)

$ErrorActionPreference = 'Stop'
$env:NG_CLI_ANALYTICS = 'false'
# No build servers left running afterwards.
$env:MSBUILDDISABLENODEREUSE = '1'
$env:UseSharedCompilation = 'false'

function Invoke-Step([string]$name, [string]$folder, [scriptblock]$command) {
    Write-Host "`n=== $name" -ForegroundColor Cyan
    Push-Location (Join-Path $PSScriptRoot $folder)
    try {
        & $command
        if ($LASTEXITCODE -ne 0) { throw "$name failed (exit code $LASTEXITCODE)." }
    }
    finally { Pop-Location }
}

Invoke-Step 'Backend restore' 'backend' { dotnet restore ECommerce.sln --locked-mode }
Invoke-Step 'Backend build' 'backend' { dotnet build ECommerce.sln --no-restore --disable-build-servers }
Invoke-Step 'Backend tests' 'backend' { dotnet test --solution ECommerce.sln --no-build --max-parallel-test-modules 1 }
Invoke-Step 'Frontend lint' 'frontend' { npm run lint }
Invoke-Step 'Frontend tests' 'frontend' { npm test }
Invoke-Step 'Frontend build' 'frontend' { npm run build }
if (-not $SkipE2E) {
    Invoke-Step 'End-to-end tests' 'e2e' { npx playwright test --grep-invert screenshot }
}
Write-Host "`nAll steps passed." -ForegroundColor Green
