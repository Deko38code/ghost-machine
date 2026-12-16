# candy-tools — public catalogue scrape + gallery

A **new, standalone** project. It does not touch, import, serve or write into any existing
project (kandy-ai, haksterAi, PhantomIDE, CineVault, …). Everything lives under
`/home/ghost/candy-tools/`.

## What it is

1. **Scraper** — `scrape-candy.py` reads the **public** candy.ai sitemap and each public
   character page, and writes one JSON row per character. No login, no API key, no private
   endpoints. Only unauthenticated public metadata.
2. **Gallery app** — `app/server.mjs`, a zero-dependency Node HTTP server that browses the
   scraped catalogue: search, category filter, image grid, detail view.

## Data (provenance)

- Source: `https://candy.ai/sitemap-en.xml` → `https://candy.ai/ai-{girlfriend,boyfriend,anime}/<slug>`
- Captured fields per character: `slug, name, category, character_id, url, primary_image, thumb`
- Output: `data-<UTCstamp>/candy.jsonl` (+ `.csv`), `data-<UTCstamp>/sitemap-en.xml`
- Nothing invented. Fields the public page does not expose (persona text, greeting, tags) are
  simply absent — they are not on the page, so they are not fabricated.

## Run the gallery

```bash
cd /home/ghost/candy-tools/app
CANDY_PORT=8090 node server.mjs
# open http://<this-box-lan-ip>:8090
```

- `GET /`                  gallery UI (phone / desktop / TV responsive)
- `GET /api/characters`    `?q=&category=&page=&limit=` → JSON
- `GET /api/stats`         counts by category
- `GET /img?u=<cdn url>`   image passthrough (allow-list: `cdn.candy.ai` only)
- `GET /health`            `{ ok, characters }`

Data is re-read per request, so a fresh scrape shows up with no restart.

## Re-scrape / resume

The scraper is resumable — re-running skips slugs already present:

```bash
python3 -I scrape-candy.py data-<stamp> data-<stamp>/candy
```

## Isolation guarantees

- Own directory `/home/ghost/candy-tools/` — not a git repo, not under any site root.
- Own port `8090` (no collision with 3579/3580/5555/8099/…).
- No writes outside `/home/ghost/candy-tools/`.
- No secrets: public data only.
