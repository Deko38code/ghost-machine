# KIMCHI tracker

Passive watcher for the `$KIMCHI` mint and the infra behind it. Read-only: public Solana RPC,
DexScreener, DNS, TLS. No logins, no auth attempts, no scanning.

## Run

```bash
cd /home/ghost/outputs/kimchi-tracker
node kimchi-track.mjs          # one cycle, human table
node kimchi-track.mjs --json   # one cycle, JSON (machine use)
node kimchi-track.mjs --quiet  # alerts only; exit 1 on a CRITICAL
```

Exit codes: `0` normal, `1` a CRITICAL event fired (currently only the 750M vault moving).

## What it measures each cycle

| Layer | Source | Tracked |
|---|---|---|
| Market | DexScreener | price, liquidity per pair + total, 24h/6h/1h volume, buys/sells, avg trade size |
| Bot cadence | Solana RPC `getSignaturesForAddress` + sample of `getTransaction` | tx/hour, median inter-arrival gap, share of gaps ≤5s, unique fee payers, program IDs, automated/human verdict |
| Wallets | RPC | vault KIMCHI balance + SOL, deployer SOL |
| Infra / IP | DNS + ipinfo | A records and ASN for 13 hosts; whether an origin IP ever stops being Cloudflare/Vercel |
| TLS | `tls.connect` | cert expiry days for the two token sites |

## Files

- `state.json` — last baseline (balances, DNS, ASN cache). Delete it to re-baseline.
- `snapshots.jsonl` — one JSON line per cycle, append-only.
- `events.jsonl` — append-only alert log (`info` / `warn` / `critical`).

## Alerts

| Severity | Fires when |
|---|---|
| CRITICAL | vault KIMCHI balance changes at all — the 75.33% moving is the entire thesis |
| WARN | deployer SOL changes; trade regime flips; traffic ×3; price ±10%; any host's A record changes |
| INFO | first baseline; a host starts resolving again or goes NXDOMAIN |

## Scheduling (owner installs — nothing schedules itself)

```cron
*/15 * * * * cd /home/ghost/outputs/kimchi-tracker && node kimchi-track.mjs --quiet >> cron.log 2>&1
```

15 minutes is deliberate: the public RPC allows a modest request rate, and the vault moving is
the only event where minutes matter.

## Add a wallet or host

Edit the `HOSTS` array at the top of `kimchi-track.mjs`, or add a watch entry beside `VAULT` /
`DEPLOYER` and a check in `diff()`. Keep new probes read-only.
