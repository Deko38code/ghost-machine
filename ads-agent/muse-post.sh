#!/bin/bash
# muse-post.sh — the 10-minute ad tick, driven by Muse (owner-directed 2026-12-05).
#
# Muse runs the tick: it calls poster.mjs, which keeps every gate (product
# rotation, 8-minute recency guard, approval flag, duplicate guard, ledger).
# Muse Code's shell tool is sandboxed without network by default on this box, so
# the run passes --sandbox-network enabled. If Muse cannot complete the run, the
# same tick is executed directly — a tick is never lost to the agent layer.
set -uo pipefail
cd /home/ghost/ads-agent || exit 1
export ADS_PLATFORMS="${ADS_PLATFORMS:-telegram,meta-page}"
export ADS_PLATFORM_GAPS="${ADS_PLATFORM_GAPS:-meta-page=21600000,telegram=480000}"

MUSE=/home/ghost/.local/bin/muse
NODE=/home/ghost/.nvm/versions/node/v24.14.0/bin/node
[ -x "$NODE" ] || NODE="$(command -v node)"
PROMPT="Run exactly this one command with your shell tool and nothing else:
node poster.mjs
Then reply with its raw stdout, verbatim. Do not run anything else."

if out="$("$MUSE" exec --approval-mode never --sandbox-network enabled --reasoning-effort minimal --max-model-steps 3 --no-session-log --disable-web-tools "$PROMPT" 2>&1)" \
   && printf '%s' "$out" | grep -q 'product='; then
  printf '%s\n' "$out" | grep -E 'product=' | tail -1
  exit 0
fi

# Fallback: Muse did not complete the tick. Run it directly so the slot is not lost.
printf '%s muse-fallback: muse did not return a tick\n' "$(date -u +%FT%TZ)"
exec "$NODE" /home/ghost/ads-agent/poster.mjs
