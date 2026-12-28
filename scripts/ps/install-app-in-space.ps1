#requires -RunAsAdministrator
param(
    [Parameter(Mandatory = $true)][string]$UserName,
    [Parameter(Mandatory = $true)][string]$CredFile,
    [Parameter(Mandatory = $true)][string]$InstallerPath,
    [string]$ExpectedRelExe = "",
    [Parameter(Mandatory = $true)][string]$ResultFile
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

try {
    if (-not (Test-Path $InstallerPath)) {
        throw "Installer not found: $InstallerPath"
    }
    if (-not (Test-Path $CredFile)) {
        throw "Credential file not found: $CredFile"
    }

    $Cred = Import-Clixml -Path $CredFile
    $StagingDir = "C:\ProgramData\TwinDeck-Staging"
    if (-not (Test-Path $StagingDir)) {
        New-Item -Path $StagingDir -ItemType Directory -Force | Out-Null
    }
    & icacls $StagingDir /grant "*S-1-5-32-545:(OI)(CI)RX" /Q | Out-Null

    $FileName = Split-Path -Leaf $InstallerPath
    $StagedInstaller = Join-Path $StagingDir $FileName
    Copy-Item -Path $InstallerPath -Destination $StagedInstaller -Force

    $TargetProfile = "C:\Users\$UserName"
    $TargetExe = if (-not [string]::IsNullOrWhiteSpace($ExpectedRelExe)) {
        Join-Path $TargetProfile $ExpectedRelExe
    } else {
        ""
    }

    # Try silent install first (/S)
    try {
        Start-Process -FilePath $StagedInstaller -ArgumentList "/S" -Credential $Cred -LoadUserProfile -WorkingDirectory $StagingDir -Wait
    } catch {}

    if ($TargetExe) {
        for ($i = 0; $i -lt 25 -and -not (Test-Path $TargetExe); $i++) {
            Start-Sleep -Seconds 1
        }
    }

    # If silent install didn't produce expected exe (or unknown path), run interactive installer
    if (-not $TargetExe -or -not (Test-Path $TargetExe)) {
        Start-Process -FilePath $StagedInstaller -Credential $Cred -LoadUserProfile -WorkingDirectory $StagingDir -Wait
        if ($TargetExe) {
            for ($i = 0; $i -lt 15 -and -not (Test-Path $TargetExe); $i++) {
                Start-Sleep -Seconds 1
            }
        }
    }

    Remove-Item -Path $StagedInstaller -Force -ErrorAction SilentlyContinue

    $FoundExe = ""
    if ($TargetExe -and (Test-Path $TargetExe)) {
        $FoundExe = $TargetExe
    }

    @{ ok = $true; installedExe = $FoundExe; verified = [bool]($FoundExe -ne "") } | ConvertTo-Json | Set-Content -Path $ResultFile -Encoding UTF8
} catch {
    @{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json | Set-Content -Path $ResultFile -Encoding UTF8
    exit 1
}
