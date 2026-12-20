#!/usr/bin/env bash
# PARROT: does the CLI get past auth? Picker precedes the auth gate, so use a real project cwd.
LOG=/tmp/fb-parrot-auth.log
: > "$LOG"
PROMPT='Call the terminal tool once with: freebuff --version  Then reply only RESULT=<output>'
printf '%s\r' "$PROMPT" | timeout 75 script -qec "freebuff --trust-agents --cwd /home/ghost694/junkalot" "$LOG" >/dev/null 2>&1
echo "script_exit=$?"
echo "--- auth-wall markers ---"
sed -e 's/\x1b\[[0-9;?]*[a-zA-Z]//g' -e 's/\r//g' "$LOG" | tr -s ' \n' \
  | grep -oiE "appears to be invalid|Press ENTER to login|Enter a coding task|RESULT=[^ ]{0,20}|Freebucks[^\n]{0,40}|GLM [0-9.]+ [A-Za-z]+|Error[^\n]{0,60}" \
  | sort -u | head -12
echo "--- tail ---"
sed -e 's/\x1b\[[0-9;?]*[a-zA-Z]//g' -e 's/\r//g' "$LOG" | tr -s ' \n' | tail -c 500
