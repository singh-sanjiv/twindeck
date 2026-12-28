#requires -RunAsAdministrator
param(
    [Parameter(Mandatory = $true)][string]$UserName,
    [Parameter(Mandatory = $true)][string]$ResultFile
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

try {
    $UserObj = Get-LocalUser -Name $UserName -ErrorAction SilentlyContinue
    if ($null -ne $UserObj) {
        Remove-LocalUser -Name $UserName
    }
    $ProfileObj = Get-CimInstance -ClassName Win32_UserProfile | Where-Object { $_.LocalPath -eq "C:\Users\$UserName" }
    if ($null -ne $ProfileObj) {
        try { Remove-CimInstance -InputObject $ProfileObj } catch {}
    }
    @{ ok = $true } | ConvertTo-Json | Set-Content -Path $ResultFile -Encoding UTF8
} catch {
    @{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json | Set-Content -Path $ResultFile -Encoding UTF8
    exit 1
}
