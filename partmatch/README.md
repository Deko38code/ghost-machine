# PartMatch

Deterministic PC part compatibility engine + multi-source part/deal finder.

Answers one question with no guessing: **will this motherboard fit that case, and
will everything I plug into it clear?** — then hands you the retailer links.

- Zero npm dependencies. Node 20+. Starts in under a second.
- Case and board specs are **harvested live from manufacturer pages**, each record
  carrying the URL it came from.
- Every check reports `pass` / `fail` / `warn` / `unknown`. Missing data becomes
  **UNKNOWN**, never a silent "fits".

```bash
node server.js            # http://127.0.0.1:4177
node scripts/seed.js      # re-harvest the catalog from vendor spec pages
```

## Why the mounting answer is exact

Motherboard screw holes are a standard, not a measurement. **Micro-ATX and
Mini-ITX hole positions are a subset of the ATX grid** (ATX spec 2.2 / microATX
spec 1.2). So if a case lists the form factor, the standoffs align — there is
nothing to estimate.

| Form factor | Footprint (rear edge × depth) | Holes | Rank |
|---|---|---|---|
| E-ATX | varies by vendor | 9 | 50 |
| ATX | 305 × 244 mm | 9 | 40 |
| Micro-ATX | 244 × 244 mm | 8 | 30 |
| Mini-ITX | 170 × 170 mm | 4 | 20 |

The three real failure modes, all covered:

1. **Case smaller than the board** — a mATX/ITX-only chassis cannot take an ATX board.
2. **E-ATX** — not a single standard (vendors ship 305×330 and 305×272), so it is
   never auto-passed; the case must list it by name.
3. **OEM/proprietary trays** (Dell/HP/Lenovo) with non-standard standoff spacing.

## What else it checks

| Check | Severity | Notes |
|---|---|---|
| Screw holes / form factor | hard | The 100% answer above |
| Board span vs tray | hard | Only when the case publishes a max board size |
| GPU length | hard | Front radiator stack is subtracted (rad depth + fan depth) |
| GPU slot thickness | hard | Card slots vs case expansion slots |
| CPU cooler height | hard | |
| PSU length | hard | |
| PSU form factor | hard | ATX vs SFX |
| Radiator support | hard | Union of every radiator field on the spec page |
| **Rear WiFi antenna clearance** | warn | Recessed rear frames lever stick antennas — see below |
| 3.5" bays | soft | |

The radiator math is deliberate: a 240/360 radiator's *size* is its length along
the front edge, not its depth. What eats GPU length is the stack through the case
(radiator depth ≈ 30 mm + fan ≈ 25 mm), so that is what gets subtracted.

### The antenna check

The owner's own failure: a Corsair 4000D clipped the rear WiFi antenna of a
B550 EAGLE WIFI6. Recessed rear frames tuck the panel behind the frame while the
top panel lip overhangs the I/O cutout. `corsair-4000d-airflow` carries that
`rearPanel.style = "recessed"` fact, so a board with antenna jacks gets a warning
instead of a silent pass. Rear-panel depth is not published anywhere, so where it
is unknown the engine says *"measure 30 mm behind the upper I/O"* rather than
asserting a fit.

## Verdicts

| Verdict | Meaning |
|---|---|
| `FIT_VERIFIED` | Every required spec is published and passes |
| `FIT_TIGHT` | Passes, but something is within 8 mm or carries a warning |
| `UNKNOWN` | A required spec is missing — cannot confirm |
| `NO_FIT` | A hard constraint fails |

## Confidence on records

`verified` (harvested now, source URL attached) → `partial` → `listed-spec`
(form factor from the vendor model naming convention, footprint from the standard)
→ `listed` (curated, not re-verified this session).

Harvested numbers pass a plausibility gate (`lib/specs.js` → `saneCaseRecord`).
A scraper that reads 358 mm into a cooler-height field is worse than one that
returns null, because null produces "cannot confirm" while a bad number produces
a confident wrong answer.

## Deals

Two layers, kept separate so the UI can be honest:

1. **Links (always on)** — deep search links into 20 retailers across US/UK/EU/CA/AU.
   Amazon, Newegg, B&H, Micro Center and eBay all return 403 to plain HTTP; the
   link is the reliable path, not a scraped price.
2. **Live prices (opt-in)** — set any of these and the adapter goes live:

```
EBAY_CLIENT_ID + EBAY_CLIENT_SECRET   # eBay Browse API
RAINFOREST_API_KEY                    # Amazon via Rainforest
SERPAPI_KEY                           # Google Shopping (all retailers)
BESTBUY_API_KEY                       # Best Buy
```

Unconfigured adapters report `not_configured` with the variable name. The app
never shows a price it did not fetch.

## API

```
GET  /api/health                 service + adapter status
GET  /api/stats                  inventory, confidence breakdown
GET  /api/boards?q=              board catalog
GET  /api/cases?q=&formFactor=   case catalog
GET  /api/parts/{gpus|coolers|psus}
POST /api/fit                    { board, build, caseId } -> one evaluation
POST /api/match                  { board, build, budgetUsd } -> ranked
POST /api/agent/run              full autoflow, returns step trace
GET  /api/agent/stream?...       same, as server-sent events
GET  /api/deals/links?q=&regions=
GET  /api/deals/live?q=
POST /api/harvest                { url, save } -> read a vendor spec page
POST /api/cases/:id/rearpanel    record measured rear-panel geometry
GET  /api/export                 whole catalog as JSON
```

Example:

```bash
curl -s -X POST http://127.0.0.1:4177/api/match \
  -H 'Content-Type: application/json' \
  -d '{"board":{"model":"B550 EAGLE WIFI6"},
       "build":{"gpu":{"lengthMm":340},"cooler":{"id":"noctua-nh-d15"},
                "radiator":{"frontMm":360}}}'
```

## Adding parts

- **By spec page** — Catalog tab → paste a manufacturer URL. The harvester reads
  `{"code":…,"value":…}` spec payloads (Corsair), two-column label/value tables
  (Fractal, Lian Li), and labelled dimension triples like
  `Product dimensions (L × W × H)`.
- **Vendor coverage today** — Corsair and Fractal harvest complete records
  (9–11 fields); Lian Li yields GPU length, cooler height, slots and dimensions
  (its radiator/spec block is partly images). Gigabyte board pages give form
  factor + exact footprint (`ATX Form Factor; 30.5cm x 24.4cm`).
- **Rear-panel geometry** cannot be harvested — it is not published. Measure it
  and post it to `/api/cases/:id/rearpanel`.

## Ranking

Verdict band → record confidence → cheapest priced → smallest chassis → largest
tightest margin. Within a verdict band the smallest case that still clears every
constraint is the efficient pick, and it is what people actually want on a desk.

## Layout

```
server.js             HTTP server, zero deps
lib/formfactors.js    the ATX grid + model-name inference
lib/fit.js            the compatibility engine (the actual answer)
lib/specs.js          spec normalisation + plausibility gate
lib/harvest.js        vendor fetchers, discovery, per-site adapters
lib/deals.js          retailer links + keyed price APIs
lib/agent.js          autoflow pipeline + part name resolution
scripts/seed.js       re-harvest the catalog
data/*.json           the catalog
public/index.html     the UI (single file, no build step)
```
