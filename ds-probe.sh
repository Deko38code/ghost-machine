#!/usr/bin/env bash
# Probe which DeepSeek route actually answers on this Dell box. Keys stay in env, never printed.
set -u

echo "== 1. local Ollama, model deepseek-v4.1-flash:cloud =="
curl -sS -m 45 -o /tmp/ds-ollama.json -w 'status:%{http_code}\n' \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer ${OLLAMA_LOCAL_KEY:-none}" \
  -d '{"model":"deepseek-v4.1-flash:cloud","messages":[{"role":"user","content":"say OK"}],"max_tokens":8,"stream":false}' \
  http://127.0.0.1:11434/v1/chat/completions
head -c 300 /tmp/ds-ollama.json | sed 's/[A-Za-z0-9_-]\{24,\}/<redacted>/g'
echo

echo "== 2. OpenRouter model list (deepseek entries) =="
curl -sS -m 30 -o /tmp/ds-or.json -w 'status:%{http_code}\n' \
  -H "Authorization: Bearer ${OPENROUTER_API_KEY:-none}" \
  https://openrouter.ai/api/v1/models
node -e 'const fs=require("fs");try{const j=JSON.parse(fs.readFileSync("/tmp/ds-or.json","utf8"));const ids=(j.data||[]).map(m=>m.id).filter(id=>/deepseek/i.test(id));console.log("deepseek_models:",ids.slice(0,12).join(", "))}catch(e){console.log("parse_fail")}'

echo "== 3. Ollama cloud key probe (api.ollama.com) =="
curl -sS -m 30 -o /dev/null -w 'status:%{http_code}\n' \
  -H "Authorization: Bearer ${OLLAMA_CLOUD_KEY_2:-none}" \
  https://ollama.com/api/tags
