# Recon — "Kimchi Trader" (@kimchi1x)

**Date:** 2026-11-30 · **Method:** passive OSINT + public DNS/RDAP/CT + read-only Solana RPC. No intrusive testing, no auth attempts.

---

## 1. Subject

| Field | Value | Confidence |
|---|---|---|
| Handle | `@kimchi1x` (X) | confirmed exists per press |
| Linked name | "Clayton Kim", b. 2004 Pasadena, ex-pro Fortnite player, USC business dropout | **unverified** — rests on a linked Instagram (`claytonkimm`) |
| Claim | ~$40M profit on official TRUMP token (Jan 2025) | **unverified** — Bubblemaps traced ~$6M, Specter found none |
| Oct 2026 | Named Pump.fun "creative partner" (Oct 20); $KIMCHI launched same day; crashed 98 % Oct 22–23 | press-confirmed |

Note: "kimchi trader" is **a person, not a platform**. Also unrelated to the "kimchi premium" (Korean exchange spread).

## 2. Domains

| Domain | Registrar / Created | State |
|---|---|---|
| **kimchitoken.com** | NameCheap · 2024-03-05 · exp 2027-03-05 · NS registrar-servers | **LIVE** — Next.js on Vercel, "Kimchi Token \| Seoul Food for Your Soul" |
| **kimchitrader.com** | Cloudflare · 2026-08-02 · exp 2027-08-02 · NS danica/mustafa.cloudflare | **DEAD** — Vercel `DEPLOYMENT_NOT_FOUND` on apex **and** www |
| kimchi.trade | — | parked lander (→ /lander) |
| kimchi1x.com | — | parked lander (→ /lander) |
| kimchicoin.com | — | parked lander (→ /lander) |
| kimchi.xyz | — | for sale (atom.com) |
| kimchitraders.com | — | for sale (Doma) |
| kimchi-trader.com, kimchitrader.{io,co,app,xyz,net,org,ai,finance,tech}, kimchitrade.com | — | NXDOMAIN |

**kimchitrader.com detail**
- TLS: apex Let's Encrypt valid to **2026-12-31**; `www` LE cert **expired 2026-10-31**.
- DNS: no MX, **no SPF, no DMARC, no CAA** → trivially spoofable if it is ever used for mail.
- CT logs: only `kimchitrader.com`, `www`, `*.kimchitrader.com` (wildcard unused — random subdomain does not resolve).
- No Wayback snapshots at all. No archive of what it served.
- Registrant is Cloudflare-redacted — **cannot confirm it belongs to the trader**; could equally be a squatter or an abandoned attempt.

**kimchitoken.com detail**
- Static Next.js (build `UXiJb8fLX7OVeGcBIe2Bs`), Vercel, `access-control-allow-origin: *`.
- `x-vercel-cache: HIT`, `age: 2400374` (~27.8 days) → **not revalidated since ~Nov 1** (site effectively abandoned post-crash).
- No `/api/*`, no `/admin`, no `/dashboard`, `/whitelist`, `/airdrop`, `/claim` (all 404). `.env` 404. No security.txt, no sitemap, robots is a soft-404.
- Page contains **no Solana address and no API keys**. Outbound links only: `x.com/kimchitoken`, a private Telegram invite (`t.me/+9XF31DMSOUU3NzAx`), `phantom.app/download`.

## 3. On-chain

**Main wallet** (the "Kimchi" wallet per Lookonchain reporting): `Gs5FHwYLrDBmCmiv5VhBLCvyiBmBYfcPedZDqR88GYeX`

- Balance: **665.35 SOL** (665,351,850,532 lamports).
- **Active right now** — 8 transactions between 15:07 and 15:20 UTC on 2026-11-29, all successful.
- Holds **750,062,914.52 KIMCHI** (token account `BNqJdBaJLVj9fjuNYGJKM4jbHqPntATBaHyY6HgKhf5P`).

**$KIMCHI mint:** `CSocnzcRpgSCr1naKcNTieWZUxb6rABe45j844m7pump` (pump.fun mint suffix → launched on pump.fun)
- Supply: **995,680,952.07** (1 B with ~4.3 M burned), 6 decimals.
- **That single wallet holds 75.3 % of circulating supply.** This matches the press report that ~75 % of supply was routed to a "Kimchi"-labelled address.

> Concentration read: one key controls 75 % of the token while the public site is 27 days stale. A single signature can move the entire float — the classic rug-shaped distribution, not a defect I found, just the structure as it stands.

## 4. Social / comms

- X: `@kimchi1x` (trader), `@kimchitoken` (token account, linked from the site).
- Telegram: private invite `+9XF31DMSOUU3NzAx` (not enumerable without joining).
- Instagram: `claytonkimm` (per press, the basis of the name link).

## 5. Security observations (non-intrusive)

1. `kimchitrader.com` has **no SPF/DMARC** — anyone can spoof mail from it today.
2. `www.kimchitrader.com` serves an **expired certificate** (Oct 31) — clients get a TLS error.
3. Apex + www both return `DEPLOYMENT_NOT_FOUND` — Vercel project deleted or unlinked; nothing serving.
4. `*.kimchitrader.com` wildcard cert exists but no wildcard DNS → anyone who can add a record inherits a valid cert name.
5. Token site is a plain static build — no server-side surface to attack, but also no security.txt / disclosure path.
6. Wallet concentration (75.3 %) and stale infra together are the material risk to any holder — operational, not exploitable.

## 6. What I could not establish

- Whether `kimchitrader.com` belongs to the trader or a third party (Cloudflare redaction).
- The full wallet cluster / the ~$40M TRUMP claim (needs paid on-chain analytics: Bubblemaps/Specter/Nansen).
- Real identity beyond the press link — no independent confirmation of "Clayton Kim".
- Telegram group contents (invite-only).

## Sources

- [Crypto Times — Who Is Kimchi Trader](https://www.cryptotimes.io/insights/who-is-kimchi-trader-pump-fun-trump-profit/)
- [Complex — Who Is Kimchi (@kimchi1x)](https://www.complex.com/pop-culture/a/complexstaff3/kimchi-kimchi1x-who-is-crypto-trader-meme-coin)
- [BitcoinFoundation — Who Is Kimchi Trader](https://bitcoinfoundation.org/news/people-in-crypto/who-is-kimchi-trader/)
- [Cryptopolitan — KIMCHI sheds 98 %](https://www.cryptopolitan.com/kimchi-token-sheds-98-30-minute-run-15m/)
- [Trenches On — Kimchi runner analysis](https://trenches-on.com/en/runners/2026-10-23-kimchi/)
- [Crypto Times — Project Kimchi crashes 98 %](https://www.cryptotimes.io/2026/10/23/project-kimchi-memecoin-crashes-98-after-pump-fun-co-founder-removes-repost/)
