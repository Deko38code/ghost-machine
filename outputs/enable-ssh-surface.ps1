# enable-ssh-surface.ps1
# Installs and enables OpenSSH Server on this Windows box, and authorizes the Dell's key
# so the Dell (10.0.0.131) can log in with no password.
#
# HOW TO RUN:
#   1. Right-click PowerShell  ->  "Run as administrator"
#   2. cd to the folder you saved this file in
#   3. powershell -ExecutionPolicy Bypass -File .\enable-ssh-surface.ps1
#
# It changes nothing else. Safe to run more than once.

$ErrorActionPreference = 'Stop'
$dellKey = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAILLS9istP8ADOjRW7hyQPngziGUWiWEZegaPO04tMs4v dekoneed@gmail.com'

function Say($m) { Write-Host "  $m" }

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
             [Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Host ""
  Write-Host "  This must run as Administrator." -ForegroundColor Yellow
  Write-Host "  Right-click PowerShell -> 'Run as administrator', then run this file again."
  Write-Host ""
  exit 1
}

Write-Host ""
Write-Host "=== 1. OpenSSH Server capability ==="
$cap = Get-WindowsCapability -Online -Name 'OpenSSH.Server*' | Select-Object -First 1
if ($null -eq $cap) { throw "OpenSSH.Server capability not offered on this Windows build." }
if ($cap.State -ne 'Installed') {
  Say "installing $($cap.Name) (may take a minute) ..."
  try {
    Add-WindowsCapability -Online -Name $cap.Name | Out-Null
    Say "installed"
  } catch {
    Write-Host "  capability install failed: $($_.Exception.Message)" -ForegroundColor Yellow
    Write-Host "  fallback - run this instead, then re-run this script:"
    Write-Host "    winget install --id Microsoft.OpenSSH.Beta -e --accept-source-agreements --accept-package-agreements"
    exit 1
  }
} else {
  Say "already installed"
}

Write-Host ""
Write-Host "=== 2. Service ==="
Set-Service -Name sshd -StartupType Automatic
if ((Get-Service sshd).Status -ne 'Running') { Start-Service sshd }
Say ("sshd: {0} / startup: {1}" -f (Get-Service sshd).Status, (Get-Service sshd).StartType)

Write-Host ""
Write-Host "=== 3. Firewall (TCP 22 inbound) ==="
if (-not (Get-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' `
    -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22 | Out-Null
  Say "rule created"
} else {
  Say "rule already present"
}

Write-Host ""
Write-Host "=== 4. Authorize the Dell's key ==="
$me = [Security.Principal.WindowsIdentity]::GetCurrent().Name
Say "current user: $me"
if ($isAdmin) {
  # Admin accounts are keyed through administrators_authorized_keys on Windows OpenSSH.
  $kf = 'C:\ProgramData\ssh\administrators_authorized_keys'
  if (-not (Test-Path $kf)) { New-Item -Path $kf -ItemType File -Force | Out-Null }
  $existing = Get-Content $kf -Raw -ErrorAction SilentlyContinue
  if ($existing -notmatch [regex]::Escape(($dellKey -split ' ')[1])) {
    Add-Content -Path $kf -Value $dellKey -Encoding ascii
    Say "key added -> $kf"
  } else {
    Say "key already present -> $kf"
  }
  # SIDs, not group names - works on any Windows UI language.
  icacls $kf /inheritance:r /grant '*S-1-5-32-544:F' /grant '*S-1-5-18:F' | Out-Null
  Say "ACLs locked to Administrators + SYSTEM"
} else {
  $kd = Join-Path $env:USERPROFILE '.ssh'
  if (-not (Test-Path $kd)) { New-Item -ItemType Directory -Path $kd -Force | Out-Null }
  $kf = Join-Path $kd 'authorized_keys'
  $existing = Get-Content $kf -Raw -ErrorAction SilentlyContinue
  if ($existing -notmatch [regex]::Escape(($dellKey -split ' ')[1])) {
    Add-Content -Path $kf -Value $dellKey -Encoding ascii
    Say "key added -> $kf"
  } else {
    Say "key already present -> $kf"
  }
  icacls $kf /inheritance:r /grant ("{0}:F" -f $env:USERNAME) /grant 'SYSTEM:F' | Out-Null
  Say "ACLs locked to $env:USERNAME + SYSTEM"
}
Restart-Service sshd
Say "sshd restarted"

Write-Host ""
Write-Host "=== 5. This box's own key (so the Surface can reach the others) ==="
$uk = Join-Path $env:USERPROFILE '.ssh\id_ed25519'
if (-not (Test-Path $uk)) {
  if (-not (Test-Path (Split-Path $uk))) { New-Item -ItemType Directory -Path (Split-Path $uk) -Force | Out-Null }
  ssh-keygen -t ed25519 -N '""' -C ("{0}@{1}" -f $env:USERNAME, $env:COMPUTERNAME) -f $uk | Out-Null
  Say "generated $uk"
} else {
  Say "already exists $uk"
}
Say "surface public key:"
Write-Host ("  " + (Get-Content "$uk.pub" -Raw).Trim())

Write-Host ""
Write-Host "=== 6. Verify ==="
$listen = Get-NetTCPConnection -LocalPort 22 -State Listen -ErrorAction SilentlyContinue
if ($listen) {
  $listen | Select-Object LocalAddress, LocalPort | Format-Table -AutoSize | Out-String | Write-Host
  Say "port 22 is LISTENING"
} else {
  Say "port 22 is NOT listening - check 'Get-Service sshd'"
}
$ips = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { $_.IPAddress -like '10.0.0.*' }).IPAddress
Say ("LAN IP(s): {0}" -f (($ips) -join ', '))
Say ("user name: {0}" -f $env:USERNAME)
Say ("host name: {0}" -f $env:COMPUTERNAME)

Write-Host ""
Write-Host "DONE. Tell the Dell it is up, and it will finish the reverse direction." -ForegroundColor Green
Write-Host ""
