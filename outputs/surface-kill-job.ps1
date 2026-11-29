<#
  surface-kill-job.ps1
  Stops the background IEX/downloader job that the PowerShell profile starts,
  and removes the profile lines that keep re-launching it.

  Run on the Surface. Admin is NOT required (the profile lives in your Documents).
    powershell -NoProfile -ExecutionPolicy Bypass -File .\surface-kill-job.ps1 -DryRun
    powershell -NoProfile -ExecutionPolicy Bypass -File .\surface-kill-job.ps1

  -DryRun only reports; it changes nothing.
  Nothing is deleted: the profile is copied to a timestamped .bak- file first,
  and offending lines are commented out (prefixed '# DISABLED-BY-OWNER: '),
  never removed.
#>

param([switch]$DryRun)

$ErrorActionPreference = 'Continue'
$log = Join-Path $env:TEMP 'surface-kill-job.log'
"" | Out-File -LiteralPath $log -Encoding UTF8
function Say([string]$m) { $m; $m | Out-File -LiteralPath $log -Append -Encoding UTF8 }

# The shape we are hunting: download-and-execute, or a hidden self-relaunch.
$pattern = 'IEX|Invoke-Expression|DownloadString|DownloadFile|Net\.WebClient|Invoke-WebRequest|Start-Job|Start-Process\s+powershell'

# Every profile that could carry it (5.1 + PowerShell 7).
$docs = [Environment]::GetFolderPath('MyDocuments')
$profiles = @(
  $PROFILE,
  (Join-Path $docs 'WindowsPowerShell\Microsoft.PowerShell_profile.ps1'),
  (Join-Path $docs 'PowerShell\Microsoft.PowerShell_profile.ps1')
) | Select-Object -Unique | Where-Object { $_ -and (Test-Path -LiteralPath $_) }

Say "=== surface-kill-job  $(Get-Date -Format s) ==="
Say "mode: $(if($DryRun){'DRY RUN (no changes)'}else{'APPLY'})"
Say "profiles found: $($profiles.Count)"

# ---------- 1. what is actually in the profiles ----------
$totalHits = 0
foreach ($p in $profiles) {
  Say ""
  Say "PROFILE: $p"
  $lines = @(Get-Content -LiteralPath $p -ErrorAction Stop)
  $hitNums = @()
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match $pattern) {
      $hitNums += ($i + 1)
      Say ("  {0,3}: {1}" -f ($i + 1), $lines[$i])
    }
  }
  $totalHits += $hitNums.Count
  if ($hitNums.Count -eq 0) { Say "  (no downloader lines)" }
}

# ---------- 2. what is running right now ----------
Say ""
Say "RUNNING JOBS (this session):"
$jobs = @(Get-Job)
if ($jobs.Count -eq 0) { Say "  (none)" }
foreach ($j in $jobs) {
  Say ("  id={0} name={1} state={2}" -f $j.Id, $j.Name, $j.State)
  Say ("     command: " + ($j.Command | Out-String -Width 4000).Trim())
}

Say ""
Say "POWERSHELL PROCESSES WHOSE COMMAND LINE MATCHES:"
$procs = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
           Where-Object { $_.CommandLine -and $_.CommandLine -match $pattern -and $_.ProcessId -ne $PID })
if ($procs.Count -eq 0) { Say "  (none)" }
foreach ($pr in $procs) {
  Say ("  pid={0}" -f $pr.ProcessId)
  Say ("     " + $pr.CommandLine)
}

if ($DryRun) {
  Say ""
  Say "DRY RUN complete - nothing changed."
  Say "Re-run without -DryRun to apply."
  exit 0
}

# ---------- 3. neutralise the persistence ----------
Say ""
foreach ($p in $profiles) {
  $raw   = [IO.File]::ReadAllText($p)
  $lines = $raw -split "`r?`n"
  $changed = $false
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match $pattern -and $lines[$i] -notmatch '^#\s*DISABLED-BY-OWNER') {
      $lines[$i] = '# DISABLED-BY-OWNER: ' + $lines[$i]
      $changed = $true
    }
  }
  if ($changed) {
    $bak = "$p.bak-$(Get-Date -Format yyyyMMddHHmmss)"
    Copy-Item -LiteralPath $p -Destination $bak -Force
    [IO.File]::WriteAllText($p, ($lines -join "`r`n"), (New-Object Text.UTF8Encoding($false)))
    Say "neutralised: $p"
    Say "  backup:     $bak"
  } else {
    Say "unchanged:  $p"
  }
}

# ---------- 4. kill the job and the process behind it ----------
Say ""
if ($jobs.Count -gt 0) {
  $jobs | Stop-Job -ErrorAction SilentlyContinue
  $jobs | Remove-Job -Force -ErrorAction SilentlyContinue
  Say "stopped and removed $($jobs.Count) job(s)"
} else {
  Say "no jobs to stop"
}

if ($procs.Count -gt 0) {
  foreach ($pr in $procs) {
    try { Stop-Process -Id $pr.ProcessId -Force -ErrorAction Stop; Say "killed pid $($pr.ProcessId)" }
    catch { Say "could not kill pid $($pr.ProcessId): $($_.Exception.Message)" }
  }
} else {
  Say "no downloader processes to kill"
}

# ---------- 5. verify ----------
Say ""
Say "=== VERIFY ==="
$still = 0
foreach ($p in $profiles) {
  $n = @(Get-Content -LiteralPath $p | Where-Object { $_ -match $pattern -and $_ -notmatch '^#\s*DISABLED-BY-OWNER' }).Count
  Say ("  {0} -> {1} active downloader line(s)" -f $p, $n)
  $still += $n
}
$liveJobs = @(Get-Job).Count
$liveProc = @(Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
              Where-Object { $_.CommandLine -and $_.CommandLine -match $pattern }).Count
Say "  jobs remaining:      $liveJobs"
Say "  matching processes:  $liveProc"
Say ""
if ($still -eq 0 -and $liveProc -eq 0) { Say "RESULT: CLEAN - persistence removed, nothing left running." }
else                                   { Say "RESULT: ATTENTION - something is still present; see lines above." }
Say "log: $log"
