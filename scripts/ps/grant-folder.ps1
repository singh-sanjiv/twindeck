#requires -RunAsAdministrator
param(
    [Parameter(Mandatory = $true)][string]$FolderPath,
    [Parameter(Mandatory = $true)][string]$ResultFile
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

try {
    if (-not (Test-Path $FolderPath)) {
        New-Item -Path $FolderPath -ItemType Directory -Force | Out-Null
    }
    & icacls $FolderPath /grant "*S-1-5-32-545:(OI)(CI)M" /Q | Out-Null
    @{ ok = $true; folderPath = $FolderPath } | ConvertTo-Json | Set-Content -Path $ResultFile -Encoding UTF8
} catch {
    @{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json | Set-Content -Path $ResultFile -Encoding UTF8
    exit 1
}
