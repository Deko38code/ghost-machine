# KIMCHI / J7Tracker — Anatomy Of A Get-Rich-Quick Scheme
**Date:** 2026-11-30 · **Scope:** public on-chain data, public marketing copy, public market APIs · **Read-only**
**Companions:** `kimchi-trader-deep-recon-20261130.md`, `kimchi-trader-tracking-20261130.md`, tracker in `kimchi-tracker/`

> This file analyses how the *pitch* works and where the money actually goes. It does not touch, probe or
> attempt to locate any infrastructure. Every figure below is either a live read or arithmetic on a live read,
> and each section says which.

---

## 1. TL;DR — the token was the advertisement, the platform is the business

| | |
|---|---|
| What the launch cost the operator | **86.06 SOL ≈ $6,200** (at SOL $72.08) |
| What it was worth on paper at ATH ($0.0477) | **≈ $37.8M** |
| What the 75.33 % stake is worth now | **≈ $965,000** on paper |
| What could actually be sold into the book | **≈ $57,000** of quote-side liquidity (one pool; ~$133.5k total across 12 pairs) |
| Cash the linked vault actually holds | **665.35 SOL ≈ $48,000** (across 571 token positions) |
| Retail drawdown from ATH | **−97.3 %** — $1,000 at ATH is **$27** today |

The get-rich-quick part is not that the token went up. It is that **an 80 %-of-supply position can be created
for $6k in one transaction, marked at $37.8M the next day, and never has to be sold** — because the operator's
real income is attention and subscriptions, both of which survive the token's price.

---

## 2. The three revenue layers (measured where possible)

| Layer | What it is | Evidence | Status |
|---|---|---|---|
| **1. The platform** | `j7tracker.io` — deploy/buy/sell/snipe/bundle terminal, four execution regions, 183,598-member Discord | Public app bundle, public docs (`/deploy/submit`, `sniper_wallets`, `tasks/start-all`), public Discord invite counts | **Measured (public)** — pricing tiers not published openly; treat revenue as unknown |
| **2. The signal funnel** | `t.me/alphacalls` ("Mduz Calls"), Discord feed groups, the bio video's `pump.fun/kimchi` link | Public links, public group page | **Measured (exists)** — subscriber counts and prices not established |
| **3. The operator's own launch** | $KIMCHI: 86 SOL dev-buy → 79.65 % of supply → 750M parked in a passive vault 57 s later | Solana RPC, create tx + transfer tx decoded | **Measured** |

Layers 1 and 2 are ordinary businesses that may be entirely legitimate. **Layer 3 is the get-rich-quick
artifact**: it is the demo, the proof-of-concept, and the marketing. It is the thing a buyer sees and thinks
"he did it, so can I" — which is exactly the conversion the funnel needs.

---

## 3. The launch math, step by step

All from the create transaction `569xgt1r…` (2026-10-20 23:00:15Z) and the transfer `5G3gvtea…` (23:01:12Z).

| Step | Amount | USD @ SOL $72.08 |
|---|---|---|
| Seed the bonding curve (single dev buy) | 86.0625 SOL | **$6,203** |
| Tokens received | 793,086,956.52 KIMCHI | — |
| Share of total supply | 79.65 % | — |
| Fee to `nozYiE1dvSc…` (vanity prefix `noz`) | 0.903125 SOL | $65 |
| Fee to `moonKfftMiGS…` (vanity prefix `moon`) | 0.0025 SOL | $0.18 |
| 57 s later: moved to vault `Gs5FHwY…` | 750,000,000 KIMCHI | — |
| Deployer kept | 43,086,956.52 KIMCHI (4.33 %) | — |
| Deployer today** | 0 KIMCHI · 0.116 SOL | **$8.38** |

**\*\* The deployer's remaining 43.09M has been sold or moved out; the token account is gone.** Proceeds are
not reconstructable from the wallet alone (it was refilled and spent), so **do not quote a realised figure for
the 43M** — it is unknown, not zero.

**The two vanity-prefixed fee recipients are the interesting line.** A solo launcher pays nothing to a third
party. Paying `noz…` and `moon…` a per-launch fee is the signature of a paid launch/bundle service — i.e. the
launch was a *product transaction*, not a hobbyist clicking "create".

### The ATH mark

| | |
|---|---|
| ATH price | $0.0477 (2026-10-21) |
| Supply | 995,680,952.07 |
| FDV at ATH | **≈ $47.5M** |
| Value of the 793M dev stake at ATH | **≈ $37.8M** |
| Time from $6.2k cost to $37.8M mark | **under 24 hours** |

This is the entire get-rich-quick story in four numbers: **$6.2k in, $37.8M marked, one day, no product
shipped.** It is also why 62,922 wallets bought it.

---

## 4. Why the mark was never money — and why the operator is trapped too

| | |
|---|---|
| 75.33 % stake marked at today's price | $965,331 |
| All quote-side liquidity across 12 pairs | ≈ $66,800 |
| Quote side of the main PumpSwap pool | ≈ $57,300 |
| 24 h volume (all pairs) | ≈ $38,600 |
| Turnover (volume ÷ FDV) | **3.0 %** — a dead book |

Selling the stake at the mark is arithmetically impossible: the book is ~6 % of the notional. Every seller
ahead of you is also the operator. That is a structural overhang, not a price event — which is why the token
fell 97 % in two days without a single "rug" transaction: **nobody had to rug it; the float was the rug.**

The honest read of the scheme's own P&L:

| Party | Cash in | Cash out (realised) | Paper |
|---|---|---|---|
| Deployer `EFSr396…` | 86.06 SOL (~$6.2k) | unknown (43M sold; wallet now $8) | 0 |
| Vault `Gs5FHwY…` | 0 | 665.35 SOL balance (~$48k, across **571** token positions) | 750.06M KIMCHI (~$965k, unsellable) |
| Retail (62,922 holders) | bought the ~20 % float | **−97 %** | ≈ $300k total float value |
| Platform + signal groups | — | subscriptions/signals (not measured) | — |

**Read that middle row twice.** The linked vault holds ~$48k of SOL — less than the *paper* value of one
percent of the token it sits on. The launch made a spectacular number on a screen and a modest amount of real
cash. The durable income was never the token; it was the audience it created.

That is not a defence of the scheme. It is the more useful finding: **these schemes monetise attention, and
the token's collapse is a cost the audience pays, not the operator.**

---

## 5. What the platform actually sells — and why that is the get-rich-fast engine

From the public docs and the 3.18 MB app bundle:

| Feature | Literal function | What it means in plain terms |
|---|---|---|
| `sniper_wallets` | Buy in the first block(s) of a new pool | **Be earlier than the person you're selling to** |
| Bundle buys | Many wallets buy in one atomic transaction | **Manufacture the appearance of broad demand** |
| `tasks/start-all`, four regions (NYC/LAX/FRA/SGP) | Automated, low-latency execution | **Remove the human from the trade** |
| `/api/distribute` | Spread tokens across wallets | **Shape the holder table** |
| `/api/signals/own-key`, feed groups | Publish calls to a following | **Monetise the audience's FOMO** |

Every one of those is a legitimate primitive in isolation and every one is standard in this market. Taken
together they describe the machine that produced KIMCHI: **one buyer at block zero, the appearance of many,
and a crowd told to hurry.**

The product's value proposition is speed relative to other buyers. That is the get-rich-quick bargain stated
plainly: *you get rich because someone else gets there second.* A market where everyone has the product
returns to zero-edge, minus fees. The only party who profits regardless of who wins the race is the one
selling the race.

---

## 6. The funnel, in order

1. **Attention** — 183k-member Discord (31k online), a Telegram calls channel, a YouTube bio video linking
   `pump.fun/kimchi`, `instagram.com/claytonkim`, `twitter.com/kimchi1x`.
2. **Proof** — a launch the audience can verify: "$KIMCHI did 100×", visible on every tracker.
3. **Product** — the terminal that lets them attempt the same launch, sold on speed.
4. **Signals** — the calls channel that keeps the audience in position between launches.
5. **The token** — optional for the operator, mandatory as the story. Note the token's own metadata URI points
   at `metadata.j7tracker.io` (NXDOMAIN), i.e. **the launch is tagged with the platform's own domain on-chain.**
   That is the funnel's proof-of-work, permanently recorded and unfixable (update authority `null`).

---

## 7. Twelve red flags this case demonstrates

Use these on the next launch someone sends you. Each is checkable in minutes on public data.

| # | Flag | KIMCHI reading |
|---|---|---|
| 1 | Top holder > 20 % | **75.33 %** in one never-signing vault |
| 2 | Top 10 > 50 % | **83.99 %** (≈80.8 % excluding the AMM pool) |
| 3 | Dev bought most of supply at launch | 79.65 % in the create tx |
| 4 | Dev stake moved to a passive wallet | 750M in 57 s, to an address that never signs |
| 5 | Fee paid to a launch/bundle service | `noz…`, `moon…` vanity recipients |
| 6 | Liquidity ≪ FDV | $66k quote vs $1.28M FDV (5 %) |
| 7 | Volume/FDV turnover < 5 % | 3.0 % |
| 8 | Bot-dominated tape | 112–304 tx/h, **median inter-arrival 0 s**, 72 % ≤ 5 s |
| 9 | Tiny average trade (retail churn) | **$49.73** |
| 10 | Metadata missing / mismatched | URI host **NXDOMAIN**; name "Aura Final Boss" vs symbol "Kimchi" |
| 11 | Anonymous operator, no company | Cloudflare-proxied, privacy-registered, no entity in docs |
| 12 | Authority revoked but concentration kept | mint/freeze/update all `null` — immutability protects the *overhang*, not you |

Flag 12 is the subtle one and worth stating clearly: **"authorities revoked" is marketed as safety.** Here it
is true — and irrelevant. The danger was never future minting; it was the 750M already printed. Immutability
just means the operator can't fix the dead metadata URI either.

---

## 8. Who profits, mechanically

| Actor | Profits from | Exposed to the token? |
|---|---|---|
| Platform (subscriptions) | Every user's hope of being first | **No** |
| Signal channel | Attention per call | **No** |
| Launch/bundle service (`noz…`, `moon…`) | Every launch it processes | **No** |
| Operator's vault | Token mark (paper) + accumulated SOL | Partly — $48k cash, $965k paper |
| Retail buyer | Price going up | **Yes, entirely** |

The asymmetry is the whole scheme: **three of five actors are paid before a single trade happens, and the only
actor who needs the token to rise is the one who just bought it.**

---

## 9. What is proven, and what is not

**Proven (reproducible via any Solana RPC, commands in §10):**
- Cost of the launch position, the 79.65 % capture, the 57-second transfer, the vault's balance and its
  never-signing behaviour, the deployer's emptied account.
- Concentration, liquidity, volume, bot cadence, average trade size (live market APIs).
- The metadata host is NXDOMAIN and the URI is frozen.
- The platform's documented features and community size (public docs, public Discord API).

**Not proven, and do not assert it:**
- That `EFSr396…` is @kimchi1x. The proven link is *tool → launch* (the on-chain metadata URI is J7Tracker's),
  not *person → wallet*.
- What the deployer realised on its 43M, or the vault's revenue split between KIMCHI and its other 571 positions.
- Platform or signal-group revenue — no public pricing was found and none is estimated here.
- Any claim that this is illegal. It may be entirely lawful; it is *structurally* a get-rich-quick scheme, and
  the numbers above are what make it one.

---

## 10. Reproduce it

```bash
MINT=CSocnzcRpgSCr1naKcNTieWZUxb6rABe45j844m7pump
RPC=https://api.mainnet-beta.solana.com

# 1. the launch: 86 SOL dev buy + the 750M transfer (see deep-recon §9 for full commands)
curl -s $RPC -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"getTransaction","params":["569xgt1rjPZCJioZUEfWjeQ8oteR5ihmc8koV1kjuW4gXTrVVGjVn7BEiFaQdAzoJAKUex2v9RMtu1zqjgEAo3Pe",{"encoding":"jsonParsed","maxSupportedTransactionVersion":1}]}'

# 2. the 75% that never moved
curl -s $RPC -H 'Content-Type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getTokenAccountsByOwner\",\"params\":[\"Gs5FHwYLrDBmCmiv5VhBLCvyiBmBYfcPedZDqR88GYeX\",{\"mint\":\"$MINT\"},{\"encoding\":\"jsonParsed\"}]}"

# 3. liquidity vs FDV, turnover, avg trade
curl -s "https://api.dexscreener.com/latest/dex/tokens/$MINT"

# 4. bot cadence
curl -s $RPC -H 'Content-Type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getSignaturesForAddress\",\"params\":[\"$MINT\",{\"limit\":400}]}"

# 5. SOL price used for every USD figure above
curl -s "https://api.dexscreener.com/latest/dex/tokens/So11111111111111111111111111111111111111112"
```

Numbers in this file: SOL $72.079, KIMCHI $0.001287 (main pool), read 2026-11-30. Re-run §10 before quoting;
they move.

---

**Outcome: VERIFIED** for §2–§8 (each figure a live read or arithmetic on one, re-runnable in §10).
**NOT ESTABLISHED:** person↔wallet attribution, platform/signal revenue, realised proceeds of the 43M.
No process, service or tunnel was started, stopped or restarted for this work; it is file writes plus
read-only public queries.
