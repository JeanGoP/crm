$ErrorActionPreference = 'Stop'
node (Join-Path $PSScriptRoot 'build-manual.mjs')
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
