# surface-triage.ps1 — read-only incident triage for a Windows PowerShell pop-up
# Run in an ADMIN PowerShell:  powershell -ExecutionPolicy Bypass -File .\surface-triage.ps1
# Writes a report to the Desktop. Changes nothing, kills nothing, deletes nothing.

$ErrorActionPreference = 'SilentlyContinue'
$out = Join-Path ([Environment]::GetFolderPath('Desktop')) ("surface-triage-{0}.txt" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$lines = New-Object System.Collections.Generic.List[string]

function Section($t) { $lines.Add(''); $lines.Add('=' * 78); $lines.Add("== $t"); $lines.Add('=' * 78) }
function Line($t)    { $lines.Add([string]$t) }

$lines.Add("Surface triage  $(Get-Date -Format o)")
$lines.Add("Host: $env:COMPUTERNAME   User: $env:USERNAME")
$lines.Add("OS:   $((Get-CimInstance Win32_OperatingSystem).Caption) build $((Get-CimInstance Win32_OperatingSystem).BuildNumber)")

# 1. Clipboard — what a ClickFix page would have staged for paste
Section '1. CLIPBOARD (truncated to 600 chars)'
try {
  Add-Type -AssemblyName System.Windows.Forms
  $cb = [System.Windows.Forms.Clipboard]::GetText()
  if ([string]::IsNullOrWhiteSpace($cb)) { Line '(empty)' }
  else {
    Line ($cb.Substring(0, [Math]::Min(600, $cb.Length)))
    if ($cb -match '(?i)(powershell|pwsh|mshta|curl|iwr|irm|http|base64|iex|invoke-)') {
      Line ''
      Line '*** SUSPICIOUS: clipboard holds an executable/download command ***'
    }
  }
} catch { Line "clipboard unreadable: $($_.Exception.Message)" }

# 2. Win+R history — the single strongest ClickFix indicator
Section '2. RUN DIALOG HISTORY (HKCU RunMRU)'
$mru = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\RunMRU'
if (Test-Path $mru) {
  (Get-ItemProperty $mru).PSObject.Properties |
    Where-Object { $_.Name -match '^[a-z]$' } |
    ForEach-Object { Line ("{0} = {1}" -f $_.Name, $_.Value) }
} else { Line '(no RunMRU key - nothing was typed into Win+R)' }

# 3. PSReadLine console history — what was actually typed in a real PowerShell
Section '3. POWERSHELL CONSOLE HISTORY (last 60 lines)'
$hist = (Get-PSReadLineOption).HistorySavePath
if ($hist -and (Test-Path $hist)) {
  $all = Get-Content $hist -Tail 400
  $all | Select-Object -Last 60 | ForEach-Object { Line $_ }
  $bad = $all | Where-Object { $_ -match '(?i)(iwr |irm |invoke-webrequest|invoke-restmethod|invoke-expression|iex|downloadstring|\.DownloadFile|-enc |-encodedcommand|frombase64|mshta|bitsadmin|certutil.*urlcache|hidden)' }
  if ($bad) { Line ''; Line '*** SUSPICIOUS COMMANDS IN HISTORY ***'; $bad | ForEach-Object { Line $_ } }
} else { Line '(no PSReadLine history file)' }

# 4. PowerShell operational log — what actually executed
Section '4. POWERSHELL/OPERATIONAL — 4104 script blocks, last 24h (filtered)'
try {
  $since = (Get-Date).AddHours(-24)
  Get-WinEvent -FilterHashtable @{ LogName='Microsoft-Windows-PowerShell/Operational'; Id=4104; StartTime=$since } -MaxEvents 400 |
    Where-Object { $_.Message -match '(?i)(downloadstring|invoke-expression|iex|frombase64|-enc |hidden|net\.webclient|iwr |irm |http)' } |
    Select-Object -First 15 |
    ForEach-Object { Line ''; Line ("[{0}] {1}" -f $_.TimeCreated, ($_.Message -replace '\s+', ' ').Substring(0, [Math]::Min(500, ($_.Message -replace '\s+',' ').Length))) }
  Line ''
  Line '-- event counts last 24h:'
  foreach ($id in 4103,4104,400,403,600) {
    $n = (Get-WinEvent -FilterHashtable @{ LogName='Microsoft-Windows-PowerShell/Operational'; Id=$id; StartTime=$since } -ErrorAction SilentlyContinue | Measure-Object).Count
    Line ("  id {0}: {1}" -f $id, $n)
  }
} catch { Line "event log unreadable: $($_.Exception.Message)" }

# 5. Process creation log — did a shell actually spawn
Section '5. PROCESS CREATION (4688) last 24h — powershell/cmd/mshta/wscript'
try {
  Get-WinEvent -FilterHashtable @{ LogName='Security'; Id=4688; StartTime=(Get-Date).AddHours(-24) } -MaxEvents 500 |
    Where-Object { $_.Message -match '(?i)(powershell|pwsh|cmd\.exe|mshta|wscript|cscript|rundll32|regsvr32|bitsadmin)' } |
    Select-Object -First 20 |
    ForEach-Object { Line ("[{0}] {1}" -f $_.TimeCreated, (($_.Message -replace '\s+',' ') -replace '.*New Process Name:\s*','').Substring(0,[Math]::Min(300, (($_.Message -replace '\s+',' ') -replace '.*New Process Name:\s*','').Length))) }
  Line '(if empty: process auditing may be off, which is normal on a personal Surface)'
} catch { Line "Security log not readable (needs admin): $($_.Exception.Message)" }

# 6. Fresh executables dropped recently
Section '6. FILES WRITTEN IN THE LAST 3 DAYS (.ps1 .bat .cmd .vbs .js .exe .lnk)'
foreach ($d in @("$env:USERPROFILE\Downloads", "$env:TEMP", "$env:APPDATA", "$env:LOCALAPPDATA\Temp")) {
  Get-ChildItem $d -Recurse -Include *.ps1,*.bat,*.cmd,*.vbs,*.js,*.exe,*.lnk -File -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -gt (Get-Date).AddDays(-3) } |
    Select-Object -First 15 | ForEach-Object { Line ("{0}  {1,10}  {2}" -f $_.LastWriteTime.ToString('MM-dd HH:mm'), $_.Length, $_.FullName) }
}

# 7. Persistence created recently
Section '7. SCHEDULED TASKS CREATED IN LAST 7 DAYS'
Get-ScheduledTask | ForEach-Object {
  $i = $_ | Get-ScheduledTaskInfo
  if ($_.TaskPath -notmatch '\\Microsoft\\' -and $i.Date -and (Get-Date $_.Date) -gt (Get-Date).AddDays(-7)) {
    Line ("{0}  {1}{2}" -f $_, $_.TaskPath, $_.TaskName)
  }
}
Get-ScheduledTask | ForEach-Object {
  $x = [xml](Export-ScheduledTask -TaskName $_.TaskName -TaskPath $_.TaskPath -ErrorAction SilentlyContinue)
  $d = $x.Task.RegistrationInfo.Date
  if ($d -and $_.TaskPath -notmatch '\\Microsoft\\' -and ([datetime]$d) -gt (Get-Date).AddDays(-7)) {
    Line ("{0}  {1}{2}  -> {3}" -f ([datetime]$d).ToString('MM-dd HH:mm'), $_.TaskPath, $_.TaskName, ($x.Task.Actions.Exec.Command + ' ' + $x.Task.Actions.Exec.Arguments))
  }
}

Section '8. STARTUP / RUN KEYS'
foreach ($k in 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run','HKLM:\Software\Microsoft\Windows\CurrentVersion\Run','HKCU:\Software\Microsoft\Windows\CurrentVersion\RunOnce','HKLM:\Software\Microsoft\Windows\CurrentVersion\RunOnce') {
  if (Test-Path $k) { Line "-- $k"; (Get-ItemProperty $k).PSObject.Properties | Where-Object { $_.Name -notmatch '^PS' } | ForEach-Object { Line ("   {0} = {1}" -f $_.Name, $_.Value) } }
}
Line '-- Startup folders'
Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup","$env:ProgramData\Microsoft\Windows\Start Menu\Programs\Startup" -ErrorAction SilentlyContinue |
  ForEach-Object { Line ("   {0}  {1}" -f $_.LastWriteTime.ToString('MM-dd HH:mm'), $_.Name) }

# 9. Defender state
Section '9. DEFENDER STATUS + THREAT HISTORY'
try {
  $s = Get-MpComputerStatus
  Line ("RealTimeProtection: {0}   AntivirusEnabled: {1}   SignatureAge(days): {2}" -f $s.RealTimeProtectionEnabled, $s.AntivirusEnabled, $s.AntivirusSignatureAge)
  Line ("LastQuickScan: {0}   LastFullScan: {1}" -f $s.QuickScanEndTime, $s.FullScanEndTime)
  $t = Get-MpThreatDetection | Sort-Object InitialDetectionTime -Descending | Select-Object -First 10
  if ($t) { $t | ForEach-Object { Line ("THREAT {0}  {1}  {2}" -f $_.InitialDetectionTime, $_.ThreatID, ($_.Resources -join '; ')) } }
  else { Line 'No threat detections recorded.' }
} catch { Line "Defender query failed: $($_.Exception.Message)" }

# 10. Outbound connections that look like a C2
Section '10. ESTABLISHED OUTBOUND (non-local, non-browser)'
Get-NetTCPConnection -State Established -ErrorAction SilentlyContinue |
  Where-Object { $_.RemoteAddress -notmatch '^(127\.|::1|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|0\.0\.0\.0)' } |
  ForEach-Object {
    $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue
    Line ("{0}:{1}  <- {2} (pid {3})" -f $_.RemoteAddress, $_.RemotePort, $p.ProcessName, $_.OwningProcess)
  } | Sort-Object -Unique

$lines.Add('')
$lines.Add("Report: $out")
$lines | Set-Content -Path $out -Encoding UTF8
Write-Host ""
Write-Host "Triage written to: $out" -ForegroundColor Green
Write-Host "Nothing on this machine was changed." -ForegroundColor Green
Write-Host ""
Write-Host "Read sections 1, 2, 3 and 5 first:" -ForegroundColor Yellow
Write-Host "  clipboard command / RunMRU entry / history command / powershell process = real execution"
Write-Host "  all four empty + a browser tab still open = it was a fake window drawn by a page"
