<#
  surface-enable-ssh.ps1
  Run ON THE SURFACE, in an elevated (Administrator) PowerShell.
  Purpose: turn on OpenSSH Server so the Dell/Mint/Parrot boxes can reach this machine
  with the same key-based access they already have to each other.

  Safe/idempotent: installs only if missing, starts the service, adds one firewall rule
  for TCP 22 on the local (Private/Domain) profiles, and installs the Dell's PUBLIC key.
  No existing setting is removed or rewritten.
#>

$ErrorActionPreference = 'Stop'

$DellPubKey = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAILLS9istP8ADOjRW7hyQPngziGUWiWEZegaPO04tMs4v dekoneed@gmail.com'
$Log = Join-Path $env:TEMP 'surface-enable-ssh.log'
function Say($m) { $line = "$(Get-Date -Format o) $m"; Write-Host $m; Add-Content -Path $Log -Value $line }

Say "== surface-enable-ssh =="
Say "host=$env:COMPUTERNAME user=$env:USERNAME elevated=$(([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))"

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Say 'ERROR: not elevated. Re-run PowerShell as Administrator.'
  exit 1
}

# 1) OpenSSH Server capability
$cap = Get-WindowsCapability -Online -Name 'OpenSSH.Server*' | Select-Object -First 1
Say "capability: $($cap.Name) state=$($cap.State)"
if ($cap.State -ne 'Installed') {
  Say 'installing OpenSSH.Server ...'
  Add-WindowsCapability -Online -Name $cap.Name | Out-Null
  Say "install result: $((Get-WindowsCapability -Online -Name 'OpenSSH.Server*' | Select-Object -First 1).State)"
} else {
  Say 'OpenSSH.Server already installed'
}

# 2) Service: auto start + start now
Set-Service -Name sshd -StartupType Automatic
if ((Get-Service sshd).Status -ne 'Running') { Start-Service sshd }
Say "sshd service: status=$((Get-Service sshd).Status) startup=$((Get-Service sshd).StartType)"

# ssh-agent is optional but standard
try { Set-Service -Name ssh-agent -StartupType Automatic; Start-Service ssh-agent -ErrorAction SilentlyContinue } catch { }

# 3) Firewall: TCP 22 inbound, local network profiles only (not Public)
$ruleName = 'OpenSSH Server (sshd)'
$existing = Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue
if (-not $existing) {
  New-NetFirewallRule -Name $ruleName -DisplayName $ruleName -Enabled True -Direction Inbound `
    -Protocol TCP -Action Allow -LocalPort 22 -Profile Private,Domain | Out-Null
  Say 'firewall rule created (TCP 22, Private+Domain)'
} else {
  Enable-NetFirewallRule -Name $ruleName
  Say 'firewall rule already present (enabled)'
}

# If a profile is Public, sshd stays unreachable on it - say so plainly
Get-NetConnectionProfile | ForEach-Object { Say "net profile: $($_.Name) = $($_.NetworkCategory)" }

# 4) Install the Dell's public key for this account
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if ($isAdmin) {
  $keyFile = Join-Path $env:ProgramData 'ssh\administrators_authorized_keys'
  $keyDir  = Join-Path $env:ProgramData 'ssh'
  if (-not (Test-Path $keyDir)) { New-Item -ItemType Directory -Path $keyDir | Out-Null }
  $cur = if (Test-Path $keyFile) { Get-Content $keyFile -Raw } else { '' }
  if ($cur -notmatch [regex]::Escape(($DellPubKey -split ' ')[1])) {
    Add-Content -Path $keyFile -Value $DellPubKey -Encoding ascii
    Say "key added to administrators_authorized_keys"
  } else { Say "key already present in administrators_authorized_keys" }
  # Windows OpenSSH requires these exact ACLs or admin keys are ignored
  icacls $keyFile /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F" | Out-Null
  Say "acl set on $keyFile"
} else {
  $keyDir = Join-Path $env:USERPROFILE '.ssh'
  $keyFile = Join-Path $keyDir 'authorized_keys'
  if (-not (Test-Path $keyDir)) { New-Item -ItemType Directory -Path $keyDir | Out-Null }
  $cur = if (Test-Path $keyFile) { Get-Content $keyFile -Raw } else { '' }
  if ($cur -notmatch [regex]::Escape(($DellPubKey -split ' ')[1])) {
    Add-Content -Path $keyFile -Value $DellPubKey -Encoding ascii
    Say "key added to $keyFile"
  } else { Say "key already present in $keyFile" }
  icacls $keyFile /inheritance:r /grant "$($env:USERNAME):F" /grant "SYSTEM:F" | Out-Null
}

# 5) Report what is actually listening
Start-Sleep -Seconds 2
$listen = Get-NetTCPConnection -LocalPort 22 -State Listen -ErrorAction SilentlyContinue
Say "listening on 22: $([bool]$listen)"
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' } |
  ForEach-Object { Say "ipv4: $($_.IPAddress)" }

Write-Host ''
Write-Host '=== DONE ===' -ForegroundColor Green
Write-Host "Windows account to SSH as: $env:USERNAME"
Write-Host "Log: $Log"
Write-Host 'Next: from the Dell run  ~/bin/ssh-mesh-check.sh  (or ssh <this-ip>) to confirm.'
