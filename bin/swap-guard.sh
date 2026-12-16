#!/usr/bin/env bash
# swap-guard.sh — measure swap pressure and thrash on this box, and keep it in a known band.
#
# Read-only by default: it measures and reports, and changes nothing.
#
# --apply   makes ONE bounded, reversible change: lowers vm.swappiness to the target band
#           (never raises it above the ceiling) when the box is swapping hard. The original
#           value is written to a state file so --revert can put it back exactly.
#
# It NEVER kills, stops, renices or restarts a process. It never runs swapoff/on. It never
# drops caches. Those are the owner's decisions, not a monitor's (CLAUDE.md §0, §2.11).
#
# Thresholds and verdict:
#   THRASH  swap-in >= 2048 KB/s   OR iowait >= 40 %
#   WATCH   swap-in >= 256 KB/s    OR iowait >= 15 %   OR swap used >= 70 %
#   OK      none of the above
#
# Exit: 0 OK, 1 WATCH, 2 THRASH, 3 usage error.

set -uo pipefail

SAMPLE_SECS="${SWAP_GUARD_SAMPLE:-3}"
TARGET_SWAPPINESS="${SWAP_GUARD_TARGET_SWAPPINESS:-20}"
CEIL_SWAPPINESS=60
LOG="${SWAP_GUARD_LOG:-$HOME/.swap-guard.log}"
STATE="${SWAP_GUARD_STATE:-$HOME/.swap-guard.state}"
VERDICT_WATCH_PSWPIN_KB=256
VERDICT_THRASH_PSWPIN_KB=2048
VERDICT_WATCH_IOWAIT=15
VERDICT_THRASH_IOWAIT=40
VERDICT_WATCH_SWAP_PCT=70

APPLY=0
REVERT=0
JSON=0
QUIET=0

usage() {
  cat <<'USAGE'
swap-guard.sh — measure swap pressure/thrash; read-only unless asked.

  swap-guard.sh                 measure and report (changes nothing)
  swap-guard.sh --json          same, machine-readable
  swap-guard.sh --apply         lower vm.swappiness into the band if swapping hard (reversible)
  swap-guard.sh --revert        restore the swappiness value saved by --apply
  swap-guard.sh --sample N      sample window in seconds (default 3)
  swap-guard.sh --quiet         print only the verdict line

Env: SWAP_GUARD_SAMPLE, SWAP_GUARD_TARGET_SWAPPINESS, SWAP_GUARD_LOG, SWAP_GUARD_STATE
Exit: 0 OK, 1 WATCH, 2 THRASH, 3 usage error.
It never kills a process, never runs swapoff/on, never drops caches.
USAGE
}

while [ $# -gt 0 ]; do
  case "$1" in
    --apply)   APPLY=1 ;;
    --revert)  REVERT=1 ;;
    --json)    JSON=1 ;;
    --quiet)   QUIET=1 ;;
    --sample)  shift; SAMPLE_SECS="${1:-}" ;;
    -h|--help) usage; exit 0 ;;
    *) echo "swap-guard: unknown argument '$1'" >&2; usage >&2; exit 3 ;;
  esac
  shift
done

case "$SAMPLE_SECS" in ''|*[!0-9]*) echo "swap-guard: --sample must be a whole number" >&2; exit 3 ;; esac
[ "$SAMPLE_SECS" -ge 1 ] || SAMPLE_SECS=1
[ "$SAMPLE_SECS" -le 30 ] || SAMPLE_SECS=30

# ---- helpers ---------------------------------------------------------------

# prints "<iowait_jiffies> <total_jiffies>"
read_cpu() {
  awk '/^cpu /{ t=0; for(i=2;i<=NF;i++) if($i ~ /^[0-9]+$/) t+=$i; print $6, t }' /proc/stat
}

read_vmstat_pages() {
  awk '/^pswpin /{i=$2} /^pswpout /{o=$2} END{print i+0, o+0}' /proc/vmstat
}

mem_kb() {
  awk -v k="$1" '$1==k":"{print $2+0}' /proc/meminfo
}

now_iso() { date -u +%Y-%m-%dT%H:%M:%SZ; }

# Can this process actually write the tunable? Root, or a working passwordless sudo.
can_tune() {
  [ "$(id -u)" -eq 0 ] && return 0
  sudo -n sysctl -n vm.swappiness >/dev/null 2>&1 && return 0
  return 1
}
tune() {
  if [ "$(id -u)" -eq 0 ]; then
    sysctl -w "vm.swappiness=$1" >/dev/null 2>&1
  else
    sudo -n sysctl -w "vm.swappiness=$1" >/dev/null 2>&1
  fi
}

# ---- measure ---------------------------------------------------------------

read -r cp_iow_a cp_tot_a < <(read_cpu)
read -r pin_a pout_a       < <(read_vmstat_pages)
sleep "$SAMPLE_SECS"
read -r cp_iow_b cp_tot_b < <(read_cpu)
read -r pin_b pout_b       < <(read_vmstat_pages)

d_iow=$(( cp_iow_b - cp_iow_a )); [ "$d_iow" -lt 0 ] && d_iow=0
d_tot=$(( cp_tot_b - cp_tot_a )); [ "$d_tot" -le 0 ] && d_tot=1
iowait_pct=$(( d_iow * 100 / d_tot ))

d_pin=$(( pin_b - pin_a ));  [ "$d_pin" -lt 0 ] && d_pin=0
d_pout=$(( pout_b - pout_a )); [ "$d_pout" -lt 0 ] && d_pout=0
pswpin_kb=$(( d_pin  * 4 / SAMPLE_SECS ))
pswpout_kb=$(( d_pout * 4 / SAMPLE_SECS ))

swap_total_kb=$(mem_kb SwapTotal)
swap_free_kb=$(mem_kb SwapFree)
mem_total_kb=$(mem_kb MemTotal)
mem_avail_kb=$(mem_kb MemAvailable)
[ "${swap_total_kb:-0}" -gt 0 ] || swap_total_kb=0
swap_used_kb=$(( swap_total_kb - swap_free_kb ))
if [ "$swap_total_kb" -gt 0 ]; then
  swap_used_pct=$(( swap_used_kb * 100 / swap_total_kb ))
else
  swap_used_pct=0
fi

loadavg=$(awk '{print $1", "$2", "$3}' /proc/loadavg)
swappiness=$(cat /proc/sys/vm/swappiness 2>/dev/null || echo '?')

verdict=OK; vcode=0
if [ "$pswpin_kb" -ge "$VERDICT_THRASH_PSWPIN_KB" ] || [ "$iowait_pct" -ge "$VERDICT_THRASH_IOWAIT" ]; then
  verdict=THRASH; vcode=2
elif [ "$pswpin_kb" -ge "$VERDICT_WATCH_PSWPIN_KB" ] || [ "$iowait_pct" -ge "$VERDICT_WATCH_IOWAIT" ] || [ "$swap_used_pct" -ge "$VERDICT_WATCH_SWAP_PCT" ]; then
  verdict=WATCH; vcode=1
fi

# top swap consumers (read-only: reads /proc/*/status, signals nothing)
top_swap() {
  local n="${1:-8}" f pid name kb
  for f in /proc/[0-9]*/status; do
    [ -r "$f" ] || continue
    pid=${f#/proc/}; pid=${pid%/status}
    name=$(awk '/^Name:/{print $2; exit}' "$f" 2>/dev/null)
    kb=$(awk '/^VmSwap:/{print $2+0; exit}' "$f" 2>/dev/null)
    [ -n "${kb:-}" ] && [ "$kb" -gt 0 ] && printf '%s %s\n' "$kb" "$name"
  done | sort -rn | head -n "$n"
}

# ---- apply / revert --------------------------------------------------------

if [ "$REVERT" -eq 1 ]; then
  if [ -r "$STATE" ]; then
    orig=$(awk -F= '$1=="orig_swappiness"{print $2}' "$STATE")
    if [ -n "${orig:-}" ]; then
      cur=$(cat /proc/sys/vm/swappiness 2>/dev/null)
      if tune "$orig"; then
        printf '%s revert swappiness %s -> %s\n' "$(now_iso)" "${cur:-?}" "$orig" >> "$LOG"
        echo "swap-guard: reverted vm.swappiness to $orig (was ${cur:-?})"
        rm -f "$STATE"
      else
        echo "swap-guard: could not revert swappiness to $orig (permission?)" >&2
        exit 3
      fi
    else
      echo "swap-guard: state file has no orig_swappiness; nothing reverted" >&2
      exit 3
    fi
  else
    echo "swap-guard: no state file at $STATE; nothing to revert"
  fi
  exit 0
fi

action="none"
needs_root=0
if [ "$APPLY" -eq 1 ] && [ "$vcode" -ge 1 ]; then
  cur_num="$swappiness"
  case "$cur_num" in ''|*[!0-9]*) cur_num="" ;; esac
  if [ -z "$cur_num" ]; then
    echo "swap-guard: cannot read current swappiness; refusing to apply" >&2
  elif [ "$cur_num" -le "$TARGET_SWAPPINESS" ]; then
    action="already-in-band"
  elif ! can_tune; then
    # measured, but not privileged enough to change it — say so, never claim an apply
    action="needs-root"
    needs_root=1
  else
    target="$TARGET_SWAPPINESS"
    [ "$target" -gt "$CEIL_SWAPPINESS" ] && target="$CEIL_SWAPPINESS"
    [ "$cur_num" -lt "$target" ] && target="$cur_num"
    if [ ! -r "$STATE" ]; then
      printf 'orig_swappiness=%s\nset_at=%s\n' "$cur_num" "$(now_iso)" > "$STATE"
      chmod 600 "$STATE" 2>/dev/null
    fi
    if tune "$target"; then
      action="swappiness $cur_num -> $target"
      printf '%s apply %s (verdict %s, swap-in %s KB/s, iowait %s%%)\n' \
        "$(now_iso)" "$action" "$verdict" "$pswpin_kb" "$iowait_pct" >> "$LOG"
      swappiness="$target"
    else
      action="apply-failed (permission?)"
    fi
  fi
fi

# ---- report ----------------------------------------------------------------

if [ "$JSON" -eq 1 ]; then
  printf '{"verdict":"%s","exit":%d,"iowait_pct":%d,"pswpin_kb_s":%d,"pswpout_kb_s":%d,"swap_used_kb":%d,"swap_total_kb":%d,"swap_used_pct":%d,"mem_avail_kb":%d,"mem_total_kb":%d,"swappiness":"%s","loadavg":"%s","sample_secs":%d,"action":"%s"}\n' \
    "$verdict" "$vcode" "$iowait_pct" "$pswpin_kb" "$pswpout_kb" \
    "$swap_used_kb" "$swap_total_kb" "$swap_used_pct" \
    "$mem_avail_kb" "$mem_total_kb" "$swappiness" "$loadavg" "$SAMPLE_SECS" "$action"
  exit "$vcode"
fi

if [ "$QUIET" -eq 1 ]; then
  printf 'swap-guard: %s — swap-in %s KB/s, iowait %s%%, swap %s%% used, swappiness %s\n' \
    "$verdict" "$pswpin_kb" "$iowait_pct" "$swap_used_pct" "$swappiness"
  exit "$vcode"
fi

echo "swap-guard ($(hostname), sample ${SAMPLE_SECS}s)"
echo "  verdict      : $verdict"
echo "  swap-in/out  : ${pswpin_kb} KB/s in · ${pswpout_kb} KB/s out"
echo "  iowait       : ${iowait_pct}%"
echo "  swap         : $(( swap_used_kb / 1024 )) MB used of $(( swap_total_kb / 1024 )) MB (${swap_used_pct}%)"
echo "  memory       : $(( mem_avail_kb / 1024 )) MB available of $(( mem_total_kb / 1024 )) MB"
echo "  loadavg      : $loadavg"
echo "  swappiness   : $swappiness (target band <= $TARGET_SWAPPINESS, ceiling $CEIL_SWAPPINESS)"
echo "  action       : $action"
if [ "$needs_root" -eq 1 ]; then
  echo "                 run it privileged to apply: sudo $0 --apply"
fi
echo "  top swap users (KB):"
top_swap 8 | awk '{printf "    %-8s %s\n", $1, $2}'
if [ "$vcode" -ge 1 ]; then
  echo
  echo "  THRASH/WATCH is measured, not acted on unless --apply was given."
  echo "  Processes are never killed by this script — that is the owner's call (CLAUDE.md §0)."
fi

exit "$vcode"
