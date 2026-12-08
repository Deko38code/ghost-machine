#!/bin/bash
# muse-post.sh — the 10-minute ad tick, driven by Muse (owner-directed 2026-12-05).
#
# Muse runs the tick: it calls poster.mjs, which keeps every gate (product
# rotation, 8-minute recency guard, approval flag, duplicate guard, ledger).
# The run carries the full tool surface — shell (--sandbox-network enabled),
# web (MUSE_ENABLE_WEB_TOOLS + endpoint proxy serving /muse-code/search) and the
# MCP groups. If Muse cannot complete the run, the same tick is executed
# directly — a tick is never lost to the agent layer.
set -uo pipefail
cd /home/ghost/ads-agent || exit 1
export ADS_PLATFORMS="${ADS_PLATFORMS:-telegram,meta-page}"
export ADS_PLATFORM_GAPS="${ADS_PLATFORM_GAPS:-meta-page=21600000,telegram=480000}"

MUSE=/home/ghost/.local/bin/muse
NODE=/home/ghost/.nvm/versions/node/v24.14.0/bin/node
[ -x "$NODE" ] || NODE="$(command -v node)"
PROXY_PORT=11501

# The relay is loopback on the relay box and 10.0.0.131 from anywhere else.
RELAY_HOST=10.0.0.131
if curl -sf -m 2 http://127.0.0.1:11434/api/version >/dev/null 2>&1; then RELAY_HOST=127.0.0.1; fi

proxy_up() { curl -sf -m 2 -o /dev/null "http://127.0.0.1:$PROXY_PORT/muse-code/models"; }

if ! proxy_up; then
  MUSE_PROXY_PORT=$PROXY_PORT MUSE_PROXY_UPSTREAM_HOST=$RELAY_HOST \
    setsid nohup "$NODE" /home/ghost/ads-agent/muse-endpoint-proxy.cjs \
    >> /home/ghost/ads-agent/logs/muse-proxy.log 2>&1 < /dev/null 3>&- &
  for _ in 1 2 3 4 5 6 7 8 9 10; do sleep 0.3; proxy_up && break; done
fi

if proxy_up; then
  BASE_URL="http://127.0.0.1:$PROXY_PORT/v1"
  export MUSE_ENABLE_WEB_TOOLS=1 MUSE_WEB_SEARCH_MODE=client
else
  BASE_URL="http://$RELAY_HOST:11434/v1"
  unset MUSE_ENABLE_WEB_TOOLS MUSE_WEB_SEARCH_MODE
  echo "muse-post: endpoint proxy unavailable — web search is off for this run" >&2
fi

PROMPT="Run exactly this one command with your shell tool and nothing else:
node poster.mjs
Then reply with its raw stdout, verbatim. Do not run anything else."

if out="$("$MUSE" exec -c "endpoint_transport.base_url=\"$BASE_URL\"" --approval-mode never --sandbox-network enabled --reasoning-effort minimal --max-model-steps 4 --no-session-log "$PROMPT" 2>&1)" \
   && printf '%s' "$out" | grep -q 'product='; then
  printf '%s\n' "$out" | grep -E 'product=' | tail -1
  exit 0
fi

# Fallback: Muse did not complete the tick. Run it directly so the slot is not lost.
printf '%s muse-fallback: muse did not return a tick\n' "$(date -u +%FT%TZ)"
exec "$NODE" /home/ghost/ads-agent/poster.mjs
