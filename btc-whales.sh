#!/usr/bin/env bash
set -euo pipefail

threshold="${1:-50}"
interval="${2:-20}"

if ! [[ "$threshold" =~ ^[0-9]+([.][0-9]+)?$ ]] ||
   ! [[ "$interval" =~ ^[1-9][0-9]*$ ]]; then
  printf 'Usage: %s [BTC-threshold] [interval-seconds]\n' "$0" >&2
  exit 2
fi

for cmd in curl jq; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    printf 'Missing dependency: %s\n' "$cmd" >&2
    exit 1
  fi
done

seen="$(mktemp)"
trap 'rm -f "$seen"' EXIT

while :; do
  if json="$(curl -fsS --max-time 20 \
      'https://blockchain.info/unconfirmed-transactions?format=json&limit=50')"; then
    jq -r --argjson threshold "$threshold" '
      .txs[] as $tx
      | $tx.out[]
      | select(.value >= ($threshold * 100000000))
      | [
          $tx.hash,
          ((.value / 100000000) | tostring),
          (.addr // "unknown")
        ]
      | @tsv
    ' <<<"$json" |
    while IFS=$'\t' read -r txid btc address; do
      key="${txid}:${address}:${btc}"
      if ! grep -Fqx "$key" "$seen"; then
        printf '%s\n' "$key" >>"$seen"
        printf '%s  %s BTC  %s  tx:%s\n' \
          "$(date -u +%FT%TZ)" "$btc" "$address" "$txid"
      fi
    done
  else
    printf '%s  mempool request failed\n' "$(date -u +%FT%TZ)" >&2
  fi
  sleep "$interval"
done
