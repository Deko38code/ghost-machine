<#
  surface-profile-diag.ps1  —  finds and optionally fixes a broken PowerShell profile.

  WHY: an error like
        ...\Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1:3 char:1
  fires when PowerShell STARTS, from the profile — not from any script you ran after.
  Until it is fixed, every PowerShell window prints it (and anything the profile was
  supposed to set up, like PATH or modules, is missing).

  READ-ONLY by default. Run with -Fix to comment out the failing line, after a backup.

  USAGE (normal PowerShell window is fine):
      powershell -ExecutionPolicy Bypass -File .\surface-profile-diag.ps1
      powershell -ExecutionPolicy Bypass -File .\surface-profile-diag.ps1 -Fix
#>
param([switch]$Fix)

$ErrorActionPreference = 'Continue'

function Show([string]$t) { Write-Host $t -ForegroundColor Cyan }
function Ok([string]$t)   { Write-Host "  OK   $t" -ForegroundColor Green }
function Bad([string]$t)  { Write-Host "  BAD  $t" -ForegroundColor Red }
function Note([string]$t) { Write-Host "  ..   $t" -ForegroundColor DarkGray }

Show "=== PowerShell version ==="
Write-Host ("  " + $PSVersionTable.PSVersion.ToString() + "  (" + $PSVersionTable.PSEdition + ")")
Write-Host ("  host: " + $Host.Name)

Show "=== Profile candidates ==="
$docs = [Environment]::GetFolderPath('MyDocuments')
$candidates = @(
  (Join-Path $docs 'WindowsPowerShell\Microsoft.PowerShell_profile.ps1'),  # 5.1, current user
  (Join-Path $docs 'PowerShell\Microsoft.PowerShell_profile.ps1'),          # 7.x, current user
  (Join-Path $docs 'WindowsPowerShell\profile.ps1'),
  (Join-Path $docs 'PowerShell\profile.ps1')
) | Select-Object -Unique

$found = @()
foreach ($p in $candidates) {
  if (Test-Path -LiteralPath $p) {
    $len = (Get-Item -LiteralPath $p).Length
    Bad ("$p  ($len bytes)")
    $found += $p
  } else {
    Note ("absent: $p")
  }
}
if ($found.Count -eq 0) {
  Ok "No profile file exists in any standard location - the error came from elsewhere."
  Write-Host ""
  Write-Host "  Check these too:" -ForegroundColor Yellow
  Write-Host "    - a policy AllUsers profile:  $env:ProgramFiles\WindowsPowerShell\Profiles\"
  Write-Host "    - OneDrive-redirected Documents: check the folder PowerShell actually reports"
  Write-Host "      (it is the 'MyDocuments' path printed above)"
}

foreach ($p in $found) {
  Show "=== Parsing $p ==="
  $tokens = $null; $parseErrors = $null
  $null = [System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$tokens, [ref]$parseErrors)

  if ($parseErrors -and $parseErrors.Count -gt 0) {
    foreach ($e in $parseErrors) {
      Bad ("line " + $e.Extent.StartLineNumber + " col " + $e.Extent.StartColumnNumber + " : " + $e.Message)
      Note ("   text: " + $e.Extent.Text)
    }
  } else {
    Ok "Parses clean (so line 3 is a RUNTIME error - a missing command or module)."
  }

  Show "=== First 12 lines of $p ==="
  $lines = Get-Content -LiteralPath $p
  for ($i = 0; $i -lt [Math]::Min(12, $lines.Count); $i++) {
    $mark = if (($i + 1) -eq 3) { '>>' } else { '  ' }
    Write-Host ("  {0} {1,3}: {2}" -f $mark, ($i + 1), $lines[$i])
  }

  Show "=== Actually running it (isolated, captures the real error) ==="
  $esc = $p.Replace("'", "''")
  $cmd = "try { . '$esc' } catch { Write-Output ('RUNTIME ERROR: ' + `$_.Exception.Message) }"
  $out = & powershell -NoProfile -ExecutionPolicy Bypass -Command $cmd 2>&1
  if ($out) { $out | ForEach-Object { Write-Host ("   " + $_) } } else { Ok "It ran with no output." }

  if ($Fix) {
    if ($lines.Count -lt 3) { Bad "File has fewer than 3 lines - nothing to comment out."; continue }
    $stamp = Get-Date -Format 'yyyyMMddTHHmmssZ'
    Copy-Item -LiteralPath $p -Destination "$p.bak-$stamp" -Force
    Ok "Backup: $p.bak-$stamp"
    $new = @()
    for ($i = 0; $i -lt $lines.Count; $i++) {
      if (($i + 1) -eq 3) {
        $new += "# [disabled $stamp by surface-profile-diag] " + $lines[$i]
      } else {
        $new += $lines[$i]
      }
    }
    Set-Content -LiteralPath $p -Value $new -Encoding UTF8
    Ok "Line 3 commented out. Re-open PowerShell: the error should be gone."
    Note "Nothing else in the profile was touched. Restore with the .bak file if needed."
  }
}

Show "=== Is sshd installed? (the thing we actually want) ==="
$cap = Get-WindowsCapability -Online -Name 'OpenSSH.Server*' -ErrorAction SilentlyContinue
if ($cap) {
  if ($cap.State -eq 'Installed') { Ok "OpenSSH.Server: Installed" } else { Bad "OpenSSH.Server: $($cap.State)" }
} else {
  Note "Could not query the capability (needs an elevated window)."
}
$svc = Get-Service -Name sshd -ErrorAction SilentlyContinue
if ($svc) {
  Ok ("sshd service: " + $svc.Status + " / " + $svc.StartType)
} else {
  Bad "sshd service: NOT PRESENT (server not installed yet)"
}
$listen = Get-NetTCPConnection -LocalPort 22 -State Listen -ErrorAction SilentlyContinue
if ($listen) { Ok "Port 22 is LISTENING" } else { Bad "Port 22 is not listening" }

Write-Host ""
if (-not $Fix) {
  Write-Host "Read-only pass done. To comment out the failing line:" -ForegroundColor Yellow
  Write-Host "   powershell -ExecutionPolicy Bypass -File .\surface-profile-diag.ps1 -Fix"
}
Write-Host ""
Write-Host "Regardless of the profile, the SSH script always runs like this:" -ForegroundColor Yellow
Write-Host "   powershell -NoProfile -ExecutionPolicy Bypass -File .\surface-enable-ssh.ps1"
