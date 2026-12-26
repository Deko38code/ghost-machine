#!/usr/bin/env bash
# junkalot-uptime.sh — synthetic uptime watchdog for junkalot.co (24/7 guard).
#
# Runs on the DELL, not the Parrot box, so it is a genuine external check:
# it never shares a failure domain with the thing it watches.
#
# What it proves, in order, so a failure is diagnosable in one line:
#   1. PUBLIC   — https://junkalot.co/ answers 200 with the real page content
#   2. ORIGIN   — next-server on Parrot (127.0.0.1:5006) answers 200 over SSH
#   3. PARROT   — the box itself is reachable
# PUBLIC=ok + ORIGIN=fail  -> tunnel/DNS problem
# PUBLIC=fail + ORIGIN=ok  -> cloudflared or edge problem
# ORIGIN=fail + PARROT=fail -> Parrot is down
#
# Alerts ONLY on state change (OK->DOWN, DOWN->OK) plus a re-alert every
# REALERT_MIN minutes while still down, so a long outage does not spam.
#
# Usage:
#   junkalot-uptime.sh            # one pass (cron)
#   junkalot-uptime.sh --verbose  # log every passing check too
#   junkalot-uptime.sh --test     # force a DOWN notification to prove alerting works
#
# Exit: 0 = site healthy, 1 = site down.
set -uo pipefail

PUBLIC_HOST="https://junkalot.co"
PARROT="ghost694@10.0.0.251"
ORIGIN_PORT=5006
ALERT_TO="${ALERT_TO:-dekekenneth840@gmail.com}"
MAIL_CLI="${MAIL_CLI:-/home/ghost/bin/mail-cli}"
ENV_FILE="${ENV_FILE:-/home/ghost/haksterAi/server/.env}"
# Tried in order until one is accepted — a revoked token must not silence alerts.
# (TOKEN_1 is revoked as of 2026-12-26; 2..6 are live.)
TG_TOKEN_VARS="${TG_TOKEN_VARS:-TELEGRAM_BOT_TOKEN_1 TELEGRAM_BOT_TOKEN_2 TELEGRAM_BOT_TOKEN_3 TELEGRAM_BOT_TOKEN_4 TELEGRAM_BOT_TOKEN_5 TELEGRAM_BOT_TOKEN_6}"
LOG="${LOG:-/home/ghost/haksterAi/logs/junkalot-uptime.log}"
STATE_DIR="${STATE_DIR:-/home/ghost/.junkalot-uptime}"
REALERT_MIN="${REALERT_MIN:-30}"
MAX_LOG_LINES="${MAX_LOG_LINES:-5000}"
CURL_OPTS=(-sS --compressed --connect-timeout 8 --max-time 25 --retry 1)

VERBOSE=0
FORCE_TEST=0
for a in "$@"; do
  case "$a" in
    --verbose) VERBOSE=1 ;;
    --test)    FORCE_TEST=1 ;;
  esac
done

mkdir -p "$STATE_DIR" "$(dirname "$LOG")" 2>/dev/null

log()  {
  local p; p="$(ps -o comm= -p "$PPID" 2>/dev/null | tr -d ' ')"
  printf '[%s] [pid=%s parent=%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$$" "${p:-?}" "$*" >> "$LOG"
}
vlog() { [ "$VERBOSE" = 1 ] && log "$*"; return 0; }

# Public pages that must all answer 200 with real Junk-A-Lot content.
PATHS=( "/" "/services" "/booking" "/contact" "/coupons" )

CHECK_FAILS=()
CHECK_NOTES=()

# ---------------------------------------------------------------- 1. PUBLIC
public_ok=1
pub_time=""
for p in "${PATHS[@]}"; do
  url="${PUBLIC_HOST}${p}"
  body=""
  code_time="$(curl "${CURL_OPTS[@]}" -o /tmp/.jkl_body.$$ -w '%{http_code} %{time_total}' "$url" 2>/dev/null)"
  code="${code_time%% *}"
  t="${code_time##* }"
  if [ "$code" != "200" ]; then
    public_ok=0
    CHECK_FAILS+=("public $p -> HTTP ${code:-timeout}")
    vlog "public FAIL $p http=${code:-timeout}"
    continue
  fi
  # sanity: the page must actually be the site, not a placeholder/block page
  if ! grep -qiE "junk" /tmp/.jkl_body.$$ 2>/dev/null; then
    public_ok=0
    CHECK_FAILS+=("public $p -> 200 but content mismatch (no 'junk' in body)")
    vlog "public FAIL $p content-mismatch"
    continue
  fi
  CHECK_NOTES+=("$p ${t}s")
  vlog "public ok $p http=200 ${t}s"
  [ -z "$pub_time" ] && pub_time="$t"
done
rm -f /tmp/.jkl_body.$$ 2>/dev/null

# ----------------------------------------------------------- 2/3. PARROT + ORIGIN
parrot_ok=0
origin_ok=0
origin_note=""
ssh_out="$(ssh -o BatchMode=yes -o ConnectTimeout=8 -o StrictHostKeyChecking=accept-new \
             "$PARROT" "curl -sS -o /dev/null -w '%{http_code} %{time_total}' --connect-timeout 5 --max-time 15 http://127.0.0.1:${ORIGIN_PORT}/" 2>/dev/null)"
if [ -n "$ssh_out" ]; then
  parrot_ok=1
  ocode="${ssh_out%% *}"
  ot="${ssh_out##* }"
  if [ "$ocode" = "200" ]; then
    origin_ok=1
    origin_note="origin 200 ${ot}s"
    vlog "origin ok 200 ${ot}s"
  else
    CHECK_FAILS+=("origin :${ORIGIN_PORT} -> HTTP ${ocode:-fail}")
    vlog "origin FAIL http=${ocode:-fail}"
  fi
else
  CHECK_FAILS+=("parrot unreachable over ssh")
  vlog "parrot FAIL ssh"
fi

# ------------------------------------------------------------------- VERDICT
healthy=1
[ "$public_ok" = 1 ] && [ "$origin_ok" = 1 ] || healthy=0

if [ "$healthy" = 1 ]; then
  diag="PUBLIC=ok ORIGIN=ok PARROT=ok"
else
  if [ "$public_ok" = 0 ] && [ "$origin_ok" = 1 ]; then
    diag="PUBLIC=FAIL ORIGIN=ok -> tunnel / DNS / Cloudflare edge problem"
  elif [ "$public_ok" = 0 ] && [ "$parrot_ok" = 0 ]; then
    diag="PUBLIC=FAIL ORIGIN=FAIL PARROT=unreachable -> Parrot box is down"
  elif [ "$public_ok" = 0 ] && [ "$origin_ok" = 0 ]; then
    diag="PUBLIC=FAIL ORIGIN=FAIL -> next-server down on Parrot (cloudflared up)"
  elif [ "$public_ok" = 1 ] && [ "$origin_ok" = 0 ]; then
    diag="PUBLIC=ok ORIGIN=FAIL -> edge serving but origin unhealthy"
  else
    diag="unknown"
  fi
fi

state_file="$STATE_DIR/state"
fail_file="$STATE_DIR/last_alert"
prev="$(cat "$state_file" 2>/dev/null || echo unknown)"
now_epoch="$(date +%s)"

# Read a value from the env file without ever echoing it.
env_get() { awk -F= -v k="$1" '$1==k { sub(/^[^=]*=/, ""); gsub(/^["'"'"']|["'"'"']$/, ""); print; exit }' "$ENV_FILE" 2>/dev/null; }

# Telegram is the primary alert path: it does not depend on the haksterAi server,
# and the token is piped through curl --config so it never lands in the process list.
send_telegram() {
  local text="$1" chat token var resp
  chat="$(env_get TELEGRAM_OWNER_CHAT)"
  [ -n "$chat" ] || return 1
  for var in $TG_TOKEN_VARS; do
    token="$(env_get "$var")"
    [ -n "$token" ] || continue
    resp="$(curl -sS --max-time 20 --config - 2>/dev/null <<EOF
url = "https://api.telegram.org/bot${token}/sendMessage"
data-urlencode = "chat_id=${chat}"
data-urlencode = "text=${text}"
data-urlencode = "disable_web_page_preview=true"
EOF
)"
    case "$resp" in
      *'"ok":true'*) log "telegram via $var"; return 0 ;;
    esac
  done
  return 1
}

# Email is the fallback. mail-cli exits 0 even when it cannot send, so success is
# judged by its output, not its exit code.
send_email() {
  local subject="$1" body="$2" out
  [ -x "$MAIL_CLI" ] || return 1
  out="$(timeout 90 "$MAIL_CLI" send --to "$ALERT_TO" --subject "$subject" --text "$body" 2>&1)"
  case "$out" in
    *"No sending account"*|*"Error:"*|*"error"*) log "email channel unavailable: $(printf '%s' "$out" | head -1)"; return 1 ;;
  esac
  return 0
}

send_alert() { # $1 subject  $2 body
  log "ALERT: $1"
  if send_telegram "$(printf '%s\n\n%s' "$1" "$2")"; then
    log "alert delivered via Telegram"
  elif send_email "$1" "$2"; then
    log "alert delivered via email to $ALERT_TO"
  else
    log "WARN: no alert channel delivered — see log"
  fi
  date +%s > "$fail_file"
}

if [ "$FORCE_TEST" = 1 ]; then
  send_alert "[TEST] junkalot.co uptime watchdog" \
    "This is a delivery test of the junkalot.co watchdog. If you received this, alerting works. No action needed."
  echo "test alert dispatched"; exit 0
fi

if [ "$healthy" = 0 ]; then
  details="$(printf '  - %s\n' "${CHECK_FAILS[@]}")"
  if [ "$prev" != "down" ]; then
    send_alert "[DOWN] junkalot.co is DOWN" \
"junkalot.co failed its synthetic check.

Diagnosis: $diag

Failed checks:
$details

Checked at: $(date -u +%Y-%m-%dT%H:%M:%SZ)
Host: $(hostname)
"
  else
    last="$(cat "$fail_file" 2>/dev/null || echo 0)"
    if [ $(( (now_epoch - last) / 60 )) -ge "$REALERT_MIN" ]; then
      send_alert "[STILL DOWN] junkalot.co ($REALERT_MIN+ min)" \
"junkalot.co is still down.

Diagnosis: $diag

Failed checks:
$details

Checked at: $(date -u +%Y-%m-%dT%H:%M:%SZ)
"
    else
      vlog "still down, within re-alert window — no email"
    fi
  fi
  echo "down" > "$state_file"
  log "DOWN $diag | ${CHECK_FAILS[*]}"
else
  if [ "$prev" = "down" ]; then
    send_alert "[RECOVERED] junkalot.co is back up" \
"junkalot.co is answering again.

Status: $diag
Public pages: ${CHECK_NOTES[*]}
$origin_note

Recovered at: $(date -u +%Y-%m-%dT%H:%M:%SZ)
"
  fi
  echo "ok" > "$state_file"
  log "OK $diag | public=[$pub_time] ${CHECK_NOTES[*]} $origin_note"
fi

# keep the log bounded
if [ -f "$LOG" ]; then
  lines=$(wc -l < "$LOG" 2>/dev/null || echo 0)
  if [ "$lines" -gt "$MAX_LOG_LINES" ]; then
    tail -n "$MAX_LOG_LINES" "$LOG" > "$LOG.tmp" 2>/dev/null && mv "$LOG.tmp" "$LOG"
  fi
fi

[ "$healthy" = 1 ] && exit 0 || exit 1
