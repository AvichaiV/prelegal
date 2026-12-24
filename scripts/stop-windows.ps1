$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Push-Location $RepoRoot
try {
    docker compose down
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Write-Host "Prelegal stopped."
}
finally {
    Pop-Location
}
