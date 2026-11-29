# J7Tracker / j7bot — Infrastructure Map & Origin-IP Assessment

**Date:** 2026-11-30
**Method:** passive only — DNS, certificate/SAN reads, HTTP GET/HEAD, public JS bundle inspection. No port scanning, no auth attempts, no fuzzing beyond a handful of documented paths. ~2–3 req/s.
**Question asked:** find the real origin IP behind the platform.

**Answer: there is no passively discoverable origin IP. Every vector is closed.**
Confirmed independently by three passes: DNS/CT, mail path, and application layer.

---

## 1. Architecture (recovered from the app's own JS bundle + CSP)

The app is a **Vite + React SPA**. Its CSP header — delivered as both `<meta>` and a response header — is the
app's own allow-list and effectively publishes its backend topology.

| Host | Role (from bundle symbols) | Edge IPs | ASN |
|---|---|---|---|
| `core.j7tracker.io` | **Auth/session + wallet-key server** — `/api/login`, `/api/auth/refresh`, `/api/auth/logout`, `/api/session-check` | 172.66.146.18 / 104.20.46.109 | AS13335 Cloudflare |
| `nyc.j7tracker.io` | **Primary API base** | same | AS13335 |
| `dfw.j7tracker.io` | API host set member | same | AS13335 |
| `nj.j7tracker.io` | **Wallets service** — `/wallets/socket.io/` | same | AS13335 |
| `util.j7tracker.io` | Chat, AI, twitter, translate, purchase, games, utils, vanity, ocr, market | same | AS13335 |
| `automations.j7tracker.io` | Automations + `wss://automations.j7tracker.io/api/ws` | same | AS13335 |
| `tx-{nyc,lax,sgp,fra}.j7tracker.io` | Regional transaction-landing hosts | same | AS13335 |
| `keyframe.j7tracker.io` | Iframe swap UI ("j7-keyframe") | same | AS13335 |
| `proxy.j7bot.io` | Image/video proxy — behaves like a **Cloudflare Worker** (`/` → 404 "Not found") | 172.67.194.63 / 104.21.57.242 | AS13335 |
| `j7bot.io` apex + www | **No records at all (NODATA)** — site not served | — | CF NS only |
| `metadata.j7tracker.io` | **NXDOMAIN** — token metadata actually lives on IPFS/Pinata (`gateway.pinata.cloud`) | — | — |

12 app-owned hosts. All 12 behind Cloudflare AS13335. No hardcoded IPs in the bundle (every IPv4-shaped match was
React SVG path data or an RFC 5737 `203.0.113.55` test fixture). No `VITE_*` / `NEXT_PUBLIC_*` env URLs.

## 2. Mail path — dead end by design

- `j7tracker.io` MX = **Proton Mail**; DKIM via `protonmail[1-3]._domainkey` → `*.domains.proton.ch`.
- SPF expands fully to **Proton AG AS62371** + `_spf2` upstream **mail-europe.com** on **UpCloud AS202053** and **OVH AS16276**.
- Reverse-IP and HTTP probes on every mail IP: only Proton customer MX hosts, **no HTTP listener**, never the app.
- `j7bot.io`, `kimchitoken.com`, `kimchitrader.com`: **no MX, no SPF, no DKIM at all.**

The usual "mail server bypasses the WAF" leak does not exist — mail is a multi-tenant privacy provider, fully
disjoint from web hosting.

## 3. Third-party infrastructure seen (not the target)

| Host | ASN | Who it really is |
|---|---|---|
| `api.mainnet-beta.solana.com` | AS46475 Limestone Networks | Solana Foundation public RPC |
| `*.fast-mainnet.helius-rpc.com` (×2 dedicated) | AS13335 (Helius) | Helius hosted RPC — no self-hosted node found |
| `bsc-dataseed.binance.org` | AS14618 Amazon ELB | Binance BSC seed |
| `robinhood.rpc.blxrbdn.com` | AS16509 Amazon Global Accelerator | BloxRoute |

No self-hosted Solana RPC node. All RPCs are third-party hosted.

## 4. Origin-leak checks — all negative

- Every app host answers `server: cloudflare`, `cf-ray`, `alt-svc: h3` — **no `X-Powered-By`, `Via`, `X-Backend`, `X-Real-IP`, `X-Served-By`.**
- Live cert for `j7tracker.io` is **single-name** — no origin hostnames, no wildcard to pivot on.
- `j7bot.io` has zero A/AAAA/MX/TXT. `metadata.j7tracker.io` is NXDOMAIN.
- No `app.* / api.* / panel.* / admin.*` resolves to a non-CDN host on any of the four domains.

## 5. Real findings (minor misconfigurations, no IP leak)

1. **Internal service map disclosed** — `GET https://util.j7tracker.io/` returns:
   ```json
   {"box":"util","services":["/settings","/ai","/chat","/twitter","/translate","/log","/purchase","/games","/ocr","/utils","/vanity"]}
   ```
   Low severity: names internal service routes, no credentials, no addresses.
2. **Default nginx welcome page** on `nj.j7tracker.io/` and all `tx-*.j7tracker.io/` (`last-modified: 2023-04-11`).
   Proves the origin web server is **nginx**, leaks no address. Indicates unconfigured vhosts.
3. **CSP allows `wss://*.j7tracker.io`** — any subdomain may open a socket. Architectural note, not a leak.
4. **Highest-value targets if ever in scope:** `core.j7tracker.io` (session cookies + wallet-key material) and
   `nyc.j7tracker.io` (primary API). Both Cloudflare-proxied.

---

## Bottom line

The operator's OPSEC on the web tier is correct: Cloudflare proxy, single-name certs, Proton Mail, no apex records,
no leaked headers, no hardcoded IPs. **Passive recon cannot produce an origin IP here because none is exposed.**
Recovering one would require an active technique against infrastructure the operator deliberately fronts — outside
passive reconnaissance, and not attempted.

**Status: no origin IP exists in public data. VERIFIED (negative), passive, read-only.**
