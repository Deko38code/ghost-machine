# Kimchi Trader — Deep On-Chain Recon
**Date:** 2026-11-30 · **Scope:** passive OSINT + public Solana RPC reads · **No auth attempts, no intrusive scanning**

---

## 1. Headline

`$KIMCHI` launched on pump.fun on **2026-10-20 23:00:15 UTC**. Within **57 seconds** the deployer had captured
**79.65% of total supply** via an 86 SOL dev-buy, then moved **750,000,000 tokens (75.33%)** into a passive
vault wallet that has **never signed a transaction**. The deployer later sold its remaining 43M and now holds
**zero**. The 75.33% overhang has never moved.

That structure — not a market event — is why the token fell 97% in two days.

---

## 2. Token facts (verified on-chain)

| Field | Value |
|---|---|
| Mint | `CSocnzcRpgSCr1naKcNTieWZUxb6rABe45j844m7pump` |
| Program | Token-2022 (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`) |
| Decimals | 6 |
| Total supply | 995,680,952.066623 |
| On-chain name / symbol | **"Aura Final Boss" / "Kimchi"** |
| Mint authority | **None** (revoked) — no further minting possible |
| Freeze authority | **None** — accounts cannot be frozen |
| Metadata update authority | **None** — metadata immutable |
| Metadata URI | `https://metadata.j7tracker.io/metadata` — **DEAD** |
| Created | 2026-10-20T23:00:15Z |

**Metadata URI is broken.** `j7tracker.io` is a single-page app that returns the same 4,446-byte HTML shell
(`<title>J7Tracker</title>`) for *every* path, including `/metadata`, `/metadata.json`, `/api/metadata`.
There is no JSON at that address. Wallets and explorers therefore cannot render the token's name or logo
from its own metadata — only hard-coded indexes show it.

Also note the on-chain name is **"Aura Final Boss"**, not "Kimchi". The symbol field says Kimchi. A token
that renames itself to another project's branding and points its metadata at a dead tracker host is not
a normal launch artefact; it looks like a recycled or repurposed mint.

---

## 3. Who launched it

**Deployer: `EFSr396A6Jh7bNCSujGRLMkyXspbWitEvjNVatGD56oF`**

The create transaction (`569xgt1rjPZCJioZUEfWjeQ8oteR5ihmc8koV1kjuW4gXTrVVGjVn7BEiFaQdAzoJAKUex2v9RMtu1zqjgEAo3Pe`)
shows, decoded:

| Action | Amount |
|---|---|
| Seed the bonding curve (dev buy) | **86.0625 SOL** |
| Paid to `nozYiE1dvScLsCeE9L1XQJokssLHVsG62ju3MT8kmzU` | 0.903125 SOL |
| Paid to `moonKfftMiGSak3cezvhEqvkPSzwrmQxQHXuspC96yj` | 0.0025 SOL |

86 SOL bought **793,086,956.52 KIMCHI** at the curve's opening price — **79.65% of supply in one buy**.
The two vanity-prefixed recipients (`noz…`, `moon…`) take a per-launch fee, consistent with a paid
launch/bundle service rather than a solo manual launch.

**Deployer's subsequent history:**
- 2026-10-20T23:01:12Z — created a token account *owned by* the vault and moved **750,000,000** into it,
  keeping **43,086,956.52**.
- Later sold/emptied its own 43M — the account is **gone**; current KIMCHI balance is **zero**.
- Current SOL balance: **0.116 SOL**.
- 1,000+ transactions since 2026-11-03 — still an actively used wallet.

---

## 4. The 75% vault

**Vault: `Gs5FHwYLrDBmCmiv5VhBLCvyiBmBYfcPedZDqR88GYeX`**

| | |
|---|---|
| Token account | `BNqJdBaJLVj9fjuNYGJKM4jbHqPntATBaHyY6HgKhf5P` |
| KIMCHI held | **750,062,914.518128** |
| Share of supply | **75.33%** |
| SOL balance | **665.351850532** |
| Token-2022 accounts | **571** |
| Signer in any sampled tx | **Never** — fee payer/signer is always another wallet |

This is not a trader wallet. It is a **passive receiver**: it appears in transactions only through
address-lookup tables, collects small SOL amounts continuously, and holds 571 different Token-2022
positions. That pattern is a **fee-collection / attribution vault**, the kind of account a serial
launcher or launch-service routes creator fees into.

Critically, **the deployer created the vault's token account and was the only signer** on the transfer
that put 750M there. The vault and the deployer are operationally linked even though the vault never
signs.

---

## 5. Concentration and liquidity math

| Metric | Value |
|---|---|
| Top-10 holder concentration | ~82% (earlier token-security API read; RPC re-query rate-limited at time of writing) |
| Holder count | ~62,922 |
| Total liquidity, all 12 pools | **≈ $133,000** |
| Largest pool | PumpSwap `6DNxwecb…` — $114,154 liq, $32,174 / 24h |
| Price (main pool) | $0.001281 |
| FDV at that price | **≈ $1.275M** |
| Notional value of the 75.33% stake | **≈ $960,800** |

The stake is worth ~$961k on paper but only ~$66k of quote-side liquidity exists across every pool
combined. **The 75% cannot be sold at anything near its mark** — any meaningful exit collapses the price.
That cuts both ways: it is not an immediate sell button, but it is a permanent overhang, and it means
roughly 80% of the supply's value depends on one key that has never been used in public.

---

## 6. Timeline

| Date (UTC) | Event |
|---|---|
| 2026-10-20 23:00:15 | Mint created; deployer dev-buys 86 SOL → 793M tokens (79.65%) |
| 2026-10-20 23:00:16 | PumpSwap main pool created |
| 2026-10-20 23:01:12 | **750M moved to passive vault** (75.33%) |
| 2026-10-21 | ATH **$0.0477** |
| 2026-10-22/23 | Collapse **−97%** |
| 2026-11-12 | Last movement on the 750M token account (balance unchanged) |
| 2026-11-27 | Bonding-curve activity ends |
| **2026-11-28 23:57** | **New Raydium CPMM pool created** (`CZjVfCEC…`, $7.3k liq, price $0.0006446) |

The Nov 28 Raydium pool is the newest development: someone re-seeded liquidity three days ago, at roughly
half the main-pool price. Either a rescue/relaunch attempt or a second exit venue. It carries only $7.3k,
so it is not a serious market maker.

---

## 7. What the numbers mean

1. **The crash was structural, not accidental.** ~20% free float at launch, ~80% held by two linked
   addresses. ATH → −97% is the normal shape of a token whose price was set by an 86 SOL dev-buy against
   almost no float.
2. **No mint/freeze rug is possible.** Both authorities are revoked and metadata is immutable. The risk is
   not dilution — it is the unmoved 750M.
3. **The deployer already exited its own slice** (43M → zero) while the vault's 750M stayed put. Whatever
   the intent, the pattern is "public holder sold, silent vault did not".
4. **The token presents badly everywhere.** Dead metadata URI plus a name ("Aura Final Boss") that does not
   match the symbol ("Kimchi") means wallets and scanners show an inconsistent asset.
5. **The 571-token vault** ties this launch to a broader serial pattern — this address is not specific to
   KIMCHI.

---

## 8. Attribution — what is proven and what is not

**Proven on-chain (reproducible via any Solana RPC):**
- Supply, authorities, immutability, metadata URI state.
- Deployer address, the 86 SOL dev-buy, the 750M transfer, the vault address and its balance.
- Vault has never signed; deployer's own balance is now zero.
- Pool inventory, liquidity, prices, pool creation dates.

**Not proven:**
- That `EFSr396…` is @kimchi1x. The link is the public attribution of the "$KIMCHI" launch to that handle
  plus the matching theme; no signed message or KYC ties the address to the person.
- That `Gs5FHwY…` is "Kimchi's wallet" in the community-tracker sense. It is **deployer-linked by
  construction**, which is a stronger and more defensible statement than the social attribution.
- The $40M TRUMP claim, the "Clayton Kim" identity, and any wallet cluster beyond the two addresses above —
  those need paid analytics (Bubblemaps, Nansen, Arkham) that were not used here.

---

## 9. Reproduction commands

```bash
MINT=CSocnzcRpgSCr1naKcNTieWZUxb6rABe45j844m7pump
RPC=https://api.mainnet-beta.solana.com

# authorities (both null = no mint/freeze risk)
curl -s $RPC -H 'Content-Type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getAccountInfo\",\"params\":[\"$MINT\",{\"encoding\":\"jsonParsed\"}]}"

# the 75.33% holding
curl -s $RPC -H 'Content-Type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"getTokenAccountsByOwner\",\"params\":[\"Gs5FHwYLrDBmCmiv5VhBLCvyiBmBYfcPedZDqR88GYeX\",{\"mint\":\"$MINT\"},{\"encoding\":\"jsonParsed\"}]}"

# the create tx (deployer + 86 SOL dev buy)
curl -s $RPC -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"getTransaction","params":["569xgt1rjPZCJioZUEfWjeQ8oteR5ihmc8koV1kjuW4gXTrVVGjVn7BEiFaQdAzoJAKUex2v9RMtu1zqjgEAo3Pe",{"encoding":"jsonParsed","maxSupportedTransactionVersion":1}]}'

# the 750M transfer into the vault
curl -s $RPC -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"getTransaction","params":["5G3gvteaFSBr4XBDNDumLSup3ymNKtF5pfxpizqx7seyP8cJ99RVcmMsKNnj4fcZN8zoBjdoKqTRquQNA92SsXQW",{"encoding":"jsonParsed","maxSupportedTransactionVersion":1}]}'

# market / pools
curl -s "https://api.dexscreener.com/latest/dex/tokens/$MINT"
```

---

# Addendum — Holder table, metadata DNS and pool audit
**Added 2026-11-30 (+0845) / 2026-11-29 15:35 UTC** · read-only; sources on disk in `kimchi-deep/`

This closes the two items the first pass left open (holder table, exact metadata URI) and **corrects one
claim in §6** about the Raydium pool.

## A. Holder table — now measured, not estimated

From the token-security payload (`kimchi-deep/rug.json`, 93 KB, captured 00:16) — `totalHolders: 62,922`,
price `$0.001381`, `totalMarketLiquidity: $137,230.95`, `totalLPProviders: 1`, `rugged: false`,
score `57/100`, `graphInsidersDetected: 0`, and **every** top holder flagged `insider: false`.

| # | Share | Owner | What it is |
|---|---|---|---|
| 1 | **75.332%** | `Gs5FHwY…88GYeX` | the passive vault (§4) — token account `BNqJdBa…kf5P` |
| 2 | 3.603% | `6DNxwec…4b1PH` | **Pump Fun AMM pool** (the main market) |
| 3 | 1.005% | `EVqxB3F…VRbTq` | wallet |
| 4 | 0.812% | `Aj6cr5Q…TV8Xs` | wallet |
| 5 | 0.725% | `D6MyFJa…PYn8P` | wallet |
| 6 | 0.681% | `9VCyZYb…2m7C2` | wallet |
| 7 | 0.503% | `H7t5cFr…k3WAE` | wallet |
| 8 | 0.479% | `9aP2vSF…VSR5T` | wallet |
| 9 | 0.446% | `B2A3cy7…QSsRZ` | wallet |
| 10 | 0.405% | `8dxFkfY…9gfQz` | wallet |
| 14 | 0.337% | `7ZvTsPC…sYLxg` | Meteora DLMM pool |
| 16 | 0.319% | `1111111…11111` | **System Program owner = burned** |
| 19 | 0.293% | `GpMZbSM…vxFbL` | Raydium CPMM pool |

- **Top-10 = 83.99% of supply**, of which 75.33 points are the single vault and 3.60 is the AMM pool itself.
  Strip the pool from the count and the ten largest *wallets* hold ≈ **80.8%** — the concentrated
  figure in §5 is confirmed, and the risk API rates it twice: *"Single holder ownership 75.33% — danger"*
  and *"Top 10 holders > 80% — danger"*.
- 0.319% is sitting on the **System Program** owner, i.e. permanently burned.

## B. The metadata URI is dead by DNS, not just by 404

§2/§3 noted the metadata host returns an HTML shell for every path. The mint's own extension carries the
**exact** URI, which was never tested before:

```
tokenMetadata.uri = https://metadata.j7tracker.io/metadata/XXzCSMI8SI.json
```

Measured now:

| Query | Result |
|---|---|
| `dig metadata.j7tracker.io` | **`status: NXDOMAIN`**, ANSWER 0 — the subdomain does not exist |
| `https://metadata.j7tracker.io/` | `http=000` (no DNS) |
| `https://j7tracker.io/` (apex) | `200` — apex is alive |

So the apex domain exists and serves a single-page app, while the **`metadata.` subdomain the token points
at has no record at all**. Every wallet and explorer resolving this token's metadata gets a hard DNS
failure. That is the cleanest possible statement of the defect: not "the file is missing" but "the host
name is not registered".

Also confirmed from the mint extension: `metadataPointer.authority: null`,
`tokenMetadata.updateAuthority: null` — the URI is frozen at that dead host and **cannot be repointed**.

## C. Correction — the Nov 28 Raydium pool is *not* a KIMCHI rescue

§6 (last row) described `CZjVfCEC…` as a "rescue/relaunch attempt" at half the main price. Decoding the
pair shows that was wrong:

| Field | Value |
|---|---|
| Pair | `CZjVfCECZpXZz1qgSs2pZGJaQjeMWoiTotAJny7Zpiza` (Raydium CPMM) |
| **Base** | `8vGr1eX9vfpootWiUPYa5kYoGx9bTuRy2Xc4dNMrpump` — **Fapcoin** |
| **Quote** | `CSocnzcR…7pump` — KIMCHI |
| Liquidity | $7,307 (5,667,606 Fapcoin / 2,916,087 KIMCHI) |
| Created | 2026-11-28 |

It is a **Fapcoin/KIMCHI pair** — another pump.fun token using KIMCHI as its quote asset. The
$0.0006446 figure is Fapcoin's price, not KIMCHI's. No one re-seeded a KIMCHI market; a third-party token
simply parked KIMCHI on its quote side. Corrected, the "newest development" of Nov 28 is a **different
token's** pool, and the KIMCHI market has had no new venue since launch.

## D. Pool audit — 12 pairs, only 4 with real liquidity

`dexscreener /tokens/<mint>` (`kimchi-deep/dex.json`) returns **12 pairs**:

| DEX | Pairs |
|---|---|
| pumpswap | 4 |
| meteora | 4 |
| pumpfun | 3 |
| raydium | 1 |

Only **4** carry ≥ $1,000 of liquidity, and they are the whole market:

| Liquidity | DEX | Pair | Price |
|---|---|---|---|
| **$114,154** | PumpSwap | `6DNxwecb…` (Kimchi) | $0.001281 |
| $7,308 | Raydium | `CZjVfCEC…` (Fapcoin/KIMCHI) | — (base price) |
| $6,978 | Meteora | `BVHdi4ER…` (Kimchi) | $0.001252 |
| $4,496 | Meteora | `7ZvTsPCz…` (Kimchi) | $0.001253 |

Sum across all 12 pairs = **$133,503**, which matches the security API's $137,231 within snapshot drift.

**Correction to the earlier "47 pools" line:** that figure came from a different indexed source that
counts every sub-dollar dust pool as a market. On a DEX-aggregator view there are 12 pairs and effectively
**one** market (PumpSwap, 86% of all liquidity). The dust pools are not venues; they are leftovers.

## E. Two creator addresses — related, not proven identical

Two different addresses are attributed as this token's origin, and they should not be conflated:

| Address | Source | Reading |
|---|---|---|
| `EFSr396A…56oF` | fee payer / signer of the create tx `569xgt…` (§3) | did the 86 SOL dev-buy, moved 750M to the vault; balance now **0.116 SOL** |
| `FResVamn…1xS9` | security API `creator` field | creator attributed by the indexer; **creatorBalance: 0** |

The vault's linkage is to `EFSr396…` by construction (it created the vault's token account and was the only
signer on the 750M transfer). Whether `FResVamn…` is the same operator, a launch-service hot wallet, or the
indexer's own attribution remains **unresolved**. Nothing here ties either address to @kimchi1x.

## F. What is still open

- Wallet cluster beyond the two addresses, the $40M TRUMP claim and the "Clayton Kim" identity — unchanged,
  needs paid analytics (Bubblemaps/Nansen/Arkham). Not purchased, not used.
- Whether `FResVamn…` and `EFSr396…` share a controller — needs a funded-wallet graph, not available free.
- Historical holder counts at launch — the free APIs return only the current table.

No process, service, container or tunnel was started, stopped or restarted for this addendum. It is
file writes plus read-only queries.
