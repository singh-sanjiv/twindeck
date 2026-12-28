<#
.SYNOPSIS
    TwinDeck 1-Click OS-Isolated App Launcher (Windows DPAPI credentials)
#>
param(
    [Parameter(Mandatory = $true)][string]$UserName,
    [Parameter(Mandatory = $true)][string]$ExePath,
    [Parameter(Mandatory = $true)][string]$CredFile,
    [string]$WorkDir = "C:\AGY-Projects",
    [string]$ExtraArgs = ""
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $WorkDir)) {
    New-Item -Path $WorkDir -ItemType Directory -Force | Out-Null
}

$Cred = $null
if (Test-Path $CredFile) {
    try { $Cred = Import-Clixml -Path $CredFile } catch { $Cred = $null }
}

if ($null -eq $Cred) {
    $Cred = Get-Credential -UserName "$env:COMPUTERNAME\$UserName" -Message "Enter password for $UserName (saved encrypted for 1-click launch)"
    if ($null -eq $Cred) { exit 0 }
    $CredDir = Split-Path -Parent $CredFile
    if (-not (Test-Path $CredDir)) { New-Item -Path $CredDir -ItemType Directory -Force | Out-Null }
    $Cred | Export-Clixml -Path $CredFile
}

$Params = @{
    FilePath         = $ExePath
    Credential       = $Cred
    LoadUserProfile  = $true
    WorkingDirectory = $WorkDir
}
if (-not [string]::IsNullOrWhiteSpace($ExtraArgs)) {
    $Params.ArgumentList = $ExtraArgs
}

Start-Process @Params
