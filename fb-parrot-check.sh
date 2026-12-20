#!/usr/bin/env bash
# Headless freebuff smoke ON PARROT (10.0.0.251). Read-only: no file edits by the agent.
set -u
timeout 190 ssh -o BatchMode=yes -o ConnectTimeout=10 parrot 'bash -lc "
cd \$HOME || exit 1
LOG=/tmp/fb-parrot-check.log
: > \$LOG
printf \"%s\r\" \"You are a smoke test. Call the terminal tool once with: freebuff --version   Then reply with the single line RESULT=<that output> and stop. Do not edit any files.\" | timeout 150 script -qec \"freebuff --trust-agents\" \$LOG >/dev/null 2>&1
echo script_exit=\$?
ls -la \$LOG
"' 2>&1 | tail -6
