#!/usr/bin/env bash
# Runs ON Parrot via: ssh parrot 'bash -s' < this
LOG=/tmp/fb-parrot-cwd.log
: > "$LOG"
PROMPT='Call the terminal tool once with: freebuff --version  Then reply only RESULT=<output>'
printf '%s\r' "$PROMPT" | timeout 90 script -qec "freebuff --trust-agents --cwd /home/ghost694" "$LOG" >/dev/null 2>&1
echo "script_exit=$?"
echo "--- screen (ANSI stripped) ---"
sed -e 's/\x1b\[[0-9;?]*[a-zA-Z]//g' -e 's/\r//g' "$LOG" | tr -s ' \n' | tail -c 900
