# Kimchi Trader — Tracking Layer: Trading, Bots, Location, IP
**Date:** 2026-11-30 · **Scope:** passive OSINT, public RPC/API/DNS/TLS · **No auth attempts, no intrusive scanning**
**Companion:** `kimchi-trader-deep-recon-20261130.md` (on-chain deep dive) and the running tracker in `kimchi-tracker/`

---

## 1. What this adds

The earlier passes proved how the token was launched and who holds it. This pass answers the
follow-up question — **is the operator a trader running bots, where does he sit, and what IPs are
actually his** — and installs a tracker that keeps answering it without me.

Three results, in order of how much they move the picture:

1. **His product is a memecoin trading-bot platform, not a hobby.** `j7tracker.io` is a multi-chain
   deploy/buy/sell/sniper/bundle terminal with a **183,598-member Discord**. The KIMCHI mint's own
   metadata points at that domain — the launch ran through this platform.
2. **The KIMCHI market is bot-dominated.** Measured cadence is machine-paced, not retail.
3. **Location is US Pacific, stated by him, not inferred.** His own video upload carries a −08:00
   offset and his bio links his Instagram by name. **No personal IP exists to find** — every
   property is behind Cloudflare/Vercel; there is no origin to leak.

---

## 2. His platform — J7Tracker

Found through the mint: the token's on-chain metadata URI is
`https://metadata.j7tracker.io/metadata/XXzCSMI8SI.json` (the subdomain is `NXDOMAIN`). That URI is
J7Tracker's own scheme, so **the KIMCHI deploy ran through J7Tracker's tooling** — a stronger and
more specific statement than "the handle @kimchi1x is probably behind it".

The live app (`j7tracker.io`, 3.18 MB React bundle) is a trading terminal with:

| Surface | Detail |
|---|---|
| Chains | Solana, BSC, Base, Ethereum, plus Robinhood-chain and Arc RPCs |
| Terminals integrated | Axiom, GMGN, Padre, Photon, pump.fun, Solscan |
| Automation | `/api/tasks/start-all`, `/api/tasks/stop`, `/api/tasks/upsert`, `automations.j7tracker.io` |
| Wallets | `/api/wallets/import`, `/api/wallets/delete`, `/api/hidden-accounts`, `/api/accounts/available` |
| Distribution | `/api/distribute`, `/api/fee/update` |
| Signals | `/api/signals/own-key`, feed groups, `/api/vamp-fetch` |
| Notifications | Telegram bot bind (`/api/telegram/add|list|remove`) |
| Auth | Cloudflare Turnstile, JWT (12 h), encrypted per-wallet API key |

The public **Deploy & Trade API docs** (`docs.j7tracker.io`) expose `POST /deploy/submit` with
`mode` selecting the launchpad, `sniper_wallets`, bundle buys, and an `"ansem"` mode, across four
regions (NA East / NA West / Europe / Asia). That is a paid infra product for launching and
sniping tokens — the same primitive that produced KIMCHI.

**Community and age**

| | |
|---|---|
| Discord | guild **J7**, id `1407855535386132490`, **183,598 members / 31,373 online**, created **2025-08-20** |
| Telegram | `t.me/alphacalls` — "**Mduz Calls**" |
| Domains | `j7tracker.io` registered 2026-01-31 (transferred 2026-04-12); `j7bot.io` registered **2026-10-06** — 14 days before the KIMCHI launch |

`j7bot.io` was registered two weeks before KIMCHI launched, on the same Cloudflare account
(frida/bjorn nameservers as `j7tracker.io`).

---

## 3. Trading analytics (measured now)

| Metric | Value |
|---|---|
| DEX pairs | **12** (only 4 with ≥ $1k liquidity) |
| Total liquidity | **$133,503** · main PumpSwap pool $114,154 |
| 24 h volume (all pairs) | **$38,159** |
| 24 h trades | **764** (362 buys / 402 sells) |
| Average trade | **$49.95** |
| Price | $0.001281 · 24 h **−8.65 %** |
| 1 h volume, main pool | $1,745 (19 buys / 5 sells) |

Average trade size under $50 across 764 trades is retail-plus-bot noise, not institutional flow.
The 24 h volume is ~29 % of total liquidity — high churn, thin book.

---

## 4. Bots — measured, not assumed

**Mint-level cadence** (400 newest signatures, sampled twice):

| Reading | Value |
|---|---|
| Traffic | **116–304 tx/hour** depending on window |
| Median inter-arrival gap | **0 s** |
| Gaps ≤ 5 s | **72 %** |
| Unique fee payers in 8 sampled txs | **3** |
| Verdict | **automated** |

Sub-second clustering with a handful of repeat fee payers is the signature of arbitrage / market-
making bots, not people clicking buy. The top sampled payer (`FHpcNSe6…`) traded 4 of 8 sampled
transactions, with 3–4 s spacing.

**Wallet-level cadence:**

| Wallet | Pattern | Reading |
|---|---|---|
| `EFSr396…` (deployer) | 1,000 sigs over 25.7 d ≈ **2.5 tx/h**, median gap 24 min, 35 gaps < 10 s | mixed — a human wallet that occasionally fires bursts |
| `Gs5FHwY…` (75 % vault) | 1,000 sigs in **20 h** ≈ 50/h, burst-heavy | receives continuously; never signs |

The deployer appears in PumpSwap swaps at **position 27 of 30 accounts with a 0.000000 SOL delta**
on every sampled swap — it is referenced as a pool-side account (creator slot), not paid and not
trading. Its balance is unchanged at **0.116203 SOL**.

**Automation surface he sells:** `tasks/start-all`, `sniper_wallets`, bundle buys, multi-region
execution endpoints. The bot traffic on KIMCHI is consistent with that product being used on its
own token.

---

## 5. Location

Three independent signals, all pointing at **US Pacific**:

| Signal | Evidence | Strength |
|---|---|---|
| Self-published timezone | His video `youtube.com/watch?v=zfYwCci42DI` reports `publishDate 2026-11-23T13:00:57−08:00` — the **uploader's own offset** | **Strong** — his content, his clock |
| On-chain activity clock | Deployer peak **19:00–03:00 UTC** = 11:00–19:00 PST; quietest 04:00–10:00 UTC = 20:00–02:00 PST | Moderate — fits a working day, but the histogram is flat (bot-assisted) |
| Public claim | Pasadena, California (press) | Corroborating |

The same video description **self-publishes the identity link**:
`pump.fun/kimchi`, `instagram.com/claytonkim`, `twitter.com/kimchi1x`. That upgrades "Clayton Kim"
from press speculation to something he published himself — though it still does not prove
`EFSr396…` is that person; the on-chain link remains to the J7Tracker deploy pipeline.

**What this is not:** an address. Timezone + city claim is where passive OSINT stops.

---

## 6. IP footprint — and why there is no personal IP

Every host resolved, twice, and ASN-checked:

| Host(s) | IP | ASN |
|---|---|---|
| `j7tracker.io`, `www`, `core`, `util`, `automations`, `nj`, `nyc`, `tx-sgp` | `104.20.46.109` | **AS13335 Cloudflare** |
| `docs`, `tx-nyc`, `tx-lax`, `tx-fra`, `dfw` | `172.66.146.18` | **AS13335 Cloudflare** |
| `proxy.j7bot.io` | `104.21.57.242`, `172.67.194.63` | **AS13335 Cloudflare** |
| `kimchitoken.com` | `76.76.21.21` | **AS16509 Amazon (Vercel anycast)** |
| `kimchitrader.com` | `216.198.79.1`, `64.29.17.1` | **AS16509 Amazon (Vercel anycast)** |
| `metadata.j7tracker.io` | — | **NXDOMAIN** |
| `j7bot.io` (apex) | — | **no A record** (only `proxy.` resolves) |

**Conclusion:** his entire estate is reverse-proxied. Cloudflare and Vercel terminate TLS; no
subdomain, CNAME or certificate exposes an origin. There is **no IP address associated with the
person** in public data.

A real IP would require one of: a court order / subpoena to Cloudflare, Vercel, X, YouTube or
Instagram; provider logs from a paid tier; or a leak from software he runs (an outbound connection
from a non-proxied service). **None of those is passive, and none was attempted.** Any "his home IP
is X" claim from open sources would be fabricated.

What the IPs *do* say: his infra is professionally fronted (Cloudflare for the app and API,
Vercel for the token sites), with execution endpoints in NYC, LAX, FRA and SGP — that is product
placement for latency, not his location.

---

## 7. Corrections to the earlier report

| Earlier line | Now |
|---|---|
| "`www` cert expired Oct 31" on kimchitoken.com | **Wrong host.** That expiry is `kimchitrader.com` (`Oct 31 2026`, still expired). `kimchitoken.com` was **reissued** — apex valid Nov 2 2026 → Jan 31 2027, `www` Nov 7 2026 → **Feb 5 2027**. The token site is maintained, not abandoned. |
| "1,000+ tx since 2026-11-03, actively used" (deployer) | Confirmed: 1,000 sigs / 25.7 d, but it **signs nothing and earns nothing** now (0.000000 SOL delta on swaps). It is referenced by the pool, not trading. |
| KIMCHI launch method | **New:** the mint's metadata host is `metadata.j7tracker.io` → the deploy came through J7Tracker's platform. The `noz…` / `moon…` fee recipients in the create tx fit a paid launch service. |

---

## 8. The tracker

`/home/ghost/outputs/kimchi-tracker/kimchi-track.mjs` — dependency-free Node, read-only.

```bash
node kimchi-track.mjs           # table
node kimchi-track.mjs --quiet   # alerts only, exit 1 on CRITICAL
```

First two cycles ran clean: baseline recorded, second cycle reported **"no change since last run"**
— balances, DNS, certs stable.

It watches: DexScreener market + volume, mint bot cadence and payers, vault and deployer balances,
A-record/ASN drift for 13 hosts, and TLS expiry. **CRITICAL fires only if the 750,062,914 KIMCHI in
the vault moves.** Logs to `snapshots.jsonl` and `events.jsonl`; cron line is in
`kimchi-tracker/README.md` (not installed — scheduling is the owner's call).

---

## 9. What is still not established

- **Who controls J7Tracker.** The docs, bundle and Discord expose no company, contact, or owner.
  The guild was created 2025-08-20; the domains are privacy-registered at Cloudflare.
- Whether `EFSr396…` (deployer), `FResVamn…` (indexer's creator), and @kimchi1x are one party. The
  metadata URI proves the *tool*; it does not prove the *person*.
- Personal IP — not obtainable passively, as in §6.
- Wallet cluster and the $40M TRUMP claim — still need paid analytics (Bubblemaps/Nansen/Arkham).

---

## 10. Reproduction

```bash
MINT=CSocnzcRpgSCr1naKcNTieWZUxb6rABe45j844m7pump
RPC=https://api.mainnet-beta.solana.com

# bot cadence — newest 400 signatures of the mint
curl -s $RPC -H 'Content-Type: application/json' \
  -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getSignaturesForAddress\",\"params\":[\"$MINT\",{\"limit\":400}]}"

# market + volume
curl -s "https://api.dexscreener.com/latest/dex/tokens/$MINT"

# his infra: all Cloudflare, no origin
for h in j7tracker.io docs.j7tracker.io tx-nyc.j7tracker.io proxy.j7bot.io kimchitoken.com; do
  echo "$h $(dig +short A $h | head -1)"; done

# registration + nameservers
curl -s https://rdap.identitydigital.services/rdap/domain/j7bot.io

# community size (public invite endpoint)
curl -s "https://discord.com/api/v9/invites/j7tracker?with_counts=true"
```

---

**Outcome: VERIFIED** for every figure in §2–§7 (each is a live read, re-runnable above).
**BLOCKED** for: J7Tracker ownership, person↔wallet attribution, and any personal IP — all three
need tooling or process that is not passive. Nothing on his infrastructure was written to; no
service was started, stopped or restarted for this work.
