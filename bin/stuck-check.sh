#!/usr/bin/env bash
# stuck-check.sh — read-only stuck / runaway / loop detector.
#
# Reports. Never kills, never signals, never changes priority. Diagnosing is
# Level 0 (CLAUDE.md §3); acting on what it finds is the owner's decision (§0, §15).
#
# Usage:
#   stuck-check.sh              # full report
#   stuck-check.sh --quiet      # only print findings that need attention
#
# Exit: 0 = nothing flagged, 1 = something flagged, 2 = usage error.
#
# The scan tools (du/find/rsync/tar) and the CineVault ffmpeg check are the two
# things that actually "make the disk flash" on this box — they are called out
# separately instead of buried in a process list.

set -u

QUIET=0
case "${1:-}" in
  "" ) ;;
  --quiet|-q ) QUIET=1 ;;
  -h|--help ) sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  * ) echo "usage: $(basename "$0") [--quiet]" >&2; exit 2 ;;
esac

FLAG=0
HOST="$(hostname)"
NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

say() { [ "$QUIET" -eq 0 ] && printf '%s\n' "$*"; }
flag() { FLAG=1; printf '  ⚠ %s\n' "$*"; }
section() { [ "$QUIET" -eq 0 ] && printf '\n== %s ==\n' "$*"; }

# Seconds a pid has been alive (from etimes), 0 if unavailable.
etimes_of() { ps -o etimes= -p "$1" 2>/dev/null | tr -d ' ' ; }
human_secs() {
  local s="${1:-0}"
  if [ "$s" -ge 86400 ]; then printf '%dd%dh' $((s/86400)) $(((s%86400)/3600))
  elif [ "$s" -ge 3600 ]; then printf '%dh%dm' $((s/3600)) $(((s%3600)/60))
  elif [ "$s" -ge 60 ]; then printf '%dm%ds' $((s/60)) $((s%60))
  else printf '%ds' "$s"; fi
}

[ "$QUIET" -eq 0 ] && printf 'stuck-check · %s · %s\n' "$HOST" "$NOW"

# ── 1. Load ───────────────────────────────────────────────────────────────────
section "load"
read -r L1 L5 L15 _ < /proc/loadavg
NCPU="$(nproc)"
say "  load ${L1} ${L5} ${L15}  on ${NCPU} cpu  (per-cpu ${L1}/${NCPU})"
# >2x cpu count sustained on the 5-min average is worth a look.
awk -v l="$L5" -v n="$NCPU" 'BEGIN{exit !(l > 2*n)}' && \
  flag "5-min load ${L5} exceeds ${NCPU}x2 — something may be runaway"

# ── 2. Disk-wait (D) and zombie processes ─────────────────────────────────────
section "uninterruptible (D) / zombie (Z)"
# A single ps sample cannot tell "in D now" from "in D for hours" — etimes is
# process age, not time-in-state. So sample D three times over ~6 s and only
# call a process persistently stuck if it is in D at every sample. That is the
# measured fact; the process age is reported separately, never as its duration.
D1="$(ps -eo pid,stat,comm --no-headers 2>/dev/null | awk '$2 ~ /^D/{print $1}')"
sleep 2
D2="$(ps -eo pid,stat,comm --no-headers 2>/dev/null | awk '$2 ~ /^D/{print $1}')"
sleep 2
D3="$(ps -eo pid,stat,comm --no-headers 2>/dev/null | awk '$2 ~ /^D/{print $1}')"
PERSIST="$(printf '%s\n%s\n%s\n' "$D1" "$D2" "$D3" | sort | uniq -c | awk '$1==3{print $2}')"
if [ -n "$PERSIST" ]; then
  for pid in $PERSIST; do
    et="$(etimes_of "$pid")"; comm="$(ps -o comm= -p "$pid" 2>/dev/null | tr -d ' ')"
    flag "pid $pid ${comm} persistently in D (uninterruptible I/O) across the 6s sample — early warning; hung if it persists ≥60s (process age $(human_secs "${et:-0}"))"
  done
else
  say "  no D-state process persisted across 6s (transient D is normal)"
fi
ZS="$(ps -eo pid,stat,etimes,comm --no-headers 2>/dev/null | awk '$2 ~ /^Z/')"
if [ -n "$ZS" ]; then
  while read -r pid st et comm; do
    [ -z "${pid:-}" ] && continue
    flag "pid $pid ${comm} is a zombie (defunct) for $(human_secs "$et") — parent not reaping"
  done <<< "$ZS"
else
  say "  no zombies"
fi

# ── 3. Scan tools that hammer the disk ────────────────────────────────────────
section "disk scanners running (du/find/rsync/tar/gzip/zip/ffmpeg-walk)"
SCANNERS="$(ps -eo pid,etimes,args --no-headers 2>/dev/null \
  | grep -E '(^|[ /])(du|find|rsync|tar|gzip|zip|xz|7z)( |$)' \
  | grep -v -E 'grep|stuck-check' )"
if [ -n "$SCANNERS" ]; then
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    pid="${line%% *}"; rest="${line#* }"; et="${rest%% *}"
    argl="$(printf '%s' "${rest#* }" | cut -c1-120)"
    if [ "${et:-0}" -ge 120 ]; then
      flag "pid $pid scanning $(human_secs "$et"): $argl"
    else
      say "  pid $pid $(human_secs "$et"): $argl"
    fi
  done <<< "$SCANNERS"
else
  say "  none"
fi

# ── 4. Long-running processes (> 30 min, excluding kernel + known daemons) ────
section "long-running (>30m)"
ps -eo pid,etimes,pcpu,comm --no-headers 2>/dev/null \
  | awk '$2 >= 1800' \
  | sort -k2 -nr \
  | awk 'NR<=15' \
  | while read -r pid et pc comm; do
      say "$(printf '  %-7s %-8s %5s%%  %s' "$pid" "$(human_secs "$et")" "$pc" "$comm")"
    done
LONGN="$(ps -eo etimes --no-headers 2>/dev/null | awk '$1>=1800' | wc -l)"
[ "$LONGN" -eq 0 ] && say "  none"

# ── 5. Top CPU right now ──────────────────────────────────────────────────────
section "top cpu now"
ps -eo pid,etimes,pcpu,comm --no-headers --sort=-pcpu 2>/dev/null | awk 'NR<=8' | \
  while read -r pid et pc comm; do
    say "$(printf '  %-7s %-8s %5s%%  %s' "$pid" "$(human_secs "$et")" "$pc" "$comm")"
  done

# A process pegged near 100% for over half an hour is the classic runaway loop.
ps -eo pid,etimes,pcpu,comm --no-headers 2>/dev/null \
  | awk '$3 >= 90 && $2 >= 1800 {printf "%s %s %s %s\n",$1,$2,$3,$4}' \
  | while read -r pid et pc comm; do
      flag "pid $pid ${comm} pegged ${pc}% for $(human_secs "$et") — possible runaway loop"
    done

# ── 6. CineVault ffmpeg vs tracked sessions (only if that app is here) ────────
if pgrep -f 'cine-vault-live.*server\.js' >/dev/null 2>&1; then
  section "cinevault transcoders"
  FF="$(pgrep -f 'cinevault-tc-' 2>/dev/null | wc -l)"
  FF4K="$(pgrep -f 'cinevault-4k-' 2>/dev/null | wc -l)"
  say "  ffmpeg transcode procs: ${FF} hls + ${FF4K} 4k"
  BODY="$(curl -fsS --max-time 3 http://127.0.0.1:8081/api/restart-status 2>/dev/null)"
  if printf '%s' "$BODY" | grep -q '"active"'; then
    ACT="$(printf '%s' "$BODY" | sed -n 's/.*"active":\([0-9]*\).*/\1/p')"
    say "  tracked active viewers: ${ACT:-unknown}"
    if [ "${ACT:-0}" -eq 0 ] && [ "$((FF+FF4K))" -gt 0 ]; then
      flag "${FF} transcoder(s) running with 0 active viewers — orphans; sweep should free them within 60s"
    fi
  else
    say "  restart-status not reachable (8081) — skipping viewer cross-check"
  fi
fi

# ── verdict ───────────────────────────────────────────────────────────────────
if [ "$FLAG" -eq 1 ]; then
  printf '\nRESULT: FLAGGED — see ⚠ lines above. Read-only; nothing was killed.\n'
  exit 1
fi
printf '\nRESULT: clean — nothing stuck, runaway, or orphaned.\n'
exit 0
