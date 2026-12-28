#requires -RunAsAdministrator
param(
    [Parameter(Mandatory = $true)][string]$UserName,
    [Parameter(Mandatory = $true)][string]$DisplayName,
    [Parameter(Mandatory = $true)][string]$Password,
    [Parameter(Mandatory = $true)][string]$CredOutPath,
    [Parameter(Mandatory = $true)][string]$SharedDir,
    [Parameter(Mandatory = $true)][string]$ResultFile
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

try {
    $SecurePass = ConvertTo-SecureString $Password -AsPlainText -Force

    # Ensure Secondary Logon service is running
    $Seclogon = Get-Service -Name "seclogon" -ErrorAction SilentlyContinue
    if ($null -ne $Seclogon) {
        if ($Seclogon.StartType -eq "Disabled") { Set-Service -Name "seclogon" -StartupType Manual }
        if ($Seclogon.Status -ne "Running") { Start-Service -Name "seclogon" }
    }

    # Create or update Standard Local Windows User (NEVER Admin)
    $Existing = Get-LocalUser -Name $UserName -ErrorAction SilentlyContinue
    if ($null -eq $Existing) {
        New-LocalUser `
            -Name $UserName `
            -Password $SecurePass `
            -FullName $DisplayName `
            -Description "TwinDeck isolated standard user profile" `
            -PasswordNeverExpires `
            -UserMayNotChangePassword | Out-Null

        $UsersGroup = Get-LocalGroup -SID "S-1-5-32-545"
        try { Add-LocalGroupMember -Group $UsersGroup -Member $UserName -ErrorAction Stop } catch {}
    } else {
        Set-LocalUser -Name $UserName -Password $SecurePass
    }

    # Ensure shared workspace folder exists and is writable by Users
    if (-not (Test-Path $SharedDir)) {
        New-Item -Path $SharedDir -ItemType Directory -Force | Out-Null
    }
    & icacls $SharedDir /grant "*S-1-5-32-545:(OI)(CI)M" /Q | Out-Null

    # Initialize user profile cleanly via a quick benign command
    $Cred = New-Object System.Management.Automation.PSCredential("$env:COMPUTERNAME\$UserName", $SecurePass)
    try {
        Start-Process -FilePath "$env:SystemRoot\System32\cmd.exe" -ArgumentList "/c exit 0" -Credential $Cred -LoadUserProfile -WorkingDirectory $SharedDir -WindowStyle Hidden -Wait
    } catch {}

    # Save DPAPI-encrypted credential XML
    $CredDir = Split-Path -Parent $CredOutPath
    if (-not (Test-Path $CredDir)) { New-Item -Path $CredDir -ItemType Directory -Force | Out-Null }
    $Cred | Export-Clixml -Path $CredOutPath

    @{ ok = $true; userName = $UserName; profilePath = "C:\Users\$UserName" } | ConvertTo-Json | Set-Content -Path $ResultFile -Encoding UTF8
} catch {
    @{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json | Set-Content -Path $ResultFile -Encoding UTF8
    exit 1
}
