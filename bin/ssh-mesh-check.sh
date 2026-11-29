#!/usr/bin/env bash
# ssh-mesh-check.sh — prove SSH reachability Dell <-> Mint <-> Parrot.
#
# Tests every direction by IP and by alias, plus loopback on each box.
# Read-only: it runs `hostname` and nothing else. No config, no writes.
#
# Usage: ssh-mesh-check.sh [-q]     (-q: only print failures and the summary)
#
# Boxes (see ~/.ssh/config on each):
#   dell    10.0.0.131  user ghost     (this box)
#   mint    10.0.0.210  user ghost     (standby)
#   parrot  10.0.0.251  user ghost694  (junkalot / phantomide)
set -u
QUIET=0
[ "${1:-}" = "-q" ] && QUIET=1

SSH_OPTS="-o BatchMode=yes -o ConnectTimeout=6 -o StrictHostKeyChecking=accept-new"
pass=0; fail=0; failed=""

say()  { [ "$QUIET" -eq 1 ] || printf '%s\n' "$*"; }
ok()   { pass=$((pass+1)); say "  ok    $*"; }
bad()  { fail=$((fail+1)); failed="$failed\n  FAIL  $*"; say "  FAIL  $*"; }

# check <from-label> <how: local|ssh hop> <target>
# hop is the ssh target used to get onto the "from" box (empty = this box).
check() {
  local from="$1" hop="$2" target="$3" out
  if [ -n "$hop" ]; then
    out=$(timeout 15 ssh $SSH_OPTS "$hop" \
      "timeout 10 ssh $SSH_OPTS $target 'hostname' 2>&1" 2>&1)
  else
    out=$(timeout 12 ssh $SSH_OPTS "$target" 'hostname' 2>&1)
  fi
  if printf '%s' "$out" | grep -qiE 'denied|refused|timed out|could not resolve|verification failed|no route'; then
    bad "$from -> $target : $(printf '%s' "$out" | tail -1 | cut -c1-90)"
  else
    ok "$from -> $target : $(printf '%s' "$out" | tail -1)"
  fi
}

say "SSH mesh check — $(date -u +%Y-%m-%dT%H:%M:%SZ)"
say ""

say "[dell]"
check dell "" 10.0.0.210
check dell "" mint
check dell "" 10.0.0.251
check dell "" parrot
check dell "" localhost

say "[mint]"
check mint mint 10.0.0.131
check mint mint dell
check mint mint 10.0.0.251
check mint mint parrot
check mint mint localhost

say "[parrot]"
check parrot parrot 10.0.0.131
check parrot parrot dell
check parrot parrot 10.0.0.210
check parrot parrot mint
check parrot parrot localhost

say ""
if [ "$fail" -eq 0 ]; then
  say "RESULT: VERIFIED — $pass/$pass links answering"
  exit 0
else
  printf 'RESULT: FAILED — %d ok, %d failed\n%s\n' "$pass" "$fail" "$failed"
  exit 1
fi
