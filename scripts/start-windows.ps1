$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Push-Location $RepoRoot
try {
    docker compose up -d --build --force-recreate
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Write-Host "Prelegal is starting at http://localhost:8000"
}
finally {
    Pop-Location
}
