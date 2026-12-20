#!/usr/bin/env bash
# Headless smoke of the freebuff CLI (the "sub agent" runner) in a pty.
# Writes raw TUI output to /tmp/fb-subagent-check.log. Read-only: no file edits.
set -u
OUT=/tmp/fb-subagent-check.log
: > "$OUT"
cd /home/ghost/cine-vault-live || exit 1
PROMPT='You are a smoke test. Call the terminal tool once with the command: freebuff --version   Then reply with the single line RESULT=<that output> and stop. Do not edit files.'
printf '%s\r' "$PROMPT" | timeout 200 script -qec "freebuff --trust-agents" "$OUT" >/dev/null 2>&1
echo "script_exit=$?"
wc -c "$OUT"
