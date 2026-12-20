# Muse Harness — standalone

A single-page admin harness for **skiv.com** and **muse.ai** video embeds. No build step, no
framework, no dependencies. Open `index.html` directly, drop it on any static host, or run the
included zero-dependency Node server to keep the list in a JSON file instead of the browser.

```
muse-harness/
├── index.html            markup + CSP
├── styles.css            dark green-on-black theme, phone/FireStick responsive
├── app.js                all logic (vanilla JS, no modules, no bundler)
├── collection-preview.html  runs the real SkivCollection (own strict CSP)
├── collection-preview.js    query-string driver for the page above
├── server.js             optional Node server: static files + the /api/videos routes
├── videos.json           the server-mode list (seed: empty)
├── package.json          start + check scripts
└── README.md
```

## Two modes, picked automatically

| | Client mode | Server mode |
|---|---|---|
| Storage | `localStorage["muse-harness.v1"]` | `videos.json` next to `server.js` |
| Needs a server | no | yes (`node server.js`) |
| How it is chosen | `GET api/videos` does not answer JSON | `GET api/videos` answers `application/json` |
| Sharing | per browser | per installation |

The header chip shows which mode is live. Nothing else differs — the same list format is used both
ways, so **Export** from one mode and **Import** into the other moves everything across.

## Client mode (static)

Copy `index.html`, `styles.css`, `app.js` anywhere and serve it. The list lives in that browser.
Note the CSP meta tag in `index.html` — if you host it somewhere that needs different sources,
change `frame-src` there (it already allows `https://skiv.com`, `*.skiv.com` and `https://muse.ai`).

## Server mode

```bash
node server.js                                   # http://127.0.0.1:5051
MUSE_HARNESS_PORT=5060 node server.js            # different port
MUSE_HARNESS_HOST=0.0.0.0 MUSE_HARNESS_PORT=5051 node server.js   # reachable on the LAN
```

```
GET    /                 the harness UI (static files from this directory)
GET    /health           { ok, mode, videos, collection, corrupt, uptime }
GET    /api/videos       the stored state
PUT    /api/videos       replace the stored state (validated, 2 MB cap)
POST   /api/videos       add one video -> 201, 409 if already listed, 400 if unusable
PATCH  /api/videos/:id   change one video's fields -> 200, 404 if absent
DELETE /api/videos/:id   remove one video -> 200, 404 if absent
```

`POST` takes either a bare id or a full URL, so the same input the add box accepts works from a
script:

```bash
curl -s localhost:5051/api/videos \
  -H 'content-type: application/json' \
  -d '{"url":"https://skiv.com/v/AbCd1234xyz","title":"Launch clip","opts":{"autoplay":true}}'
```

`?host=muse.ai` narrows `PATCH`/`DELETE` when the same id exists on both hosts.

Writes are atomic — the new file is written to `.videos.json.<pid>.<ms>.tmp`, the previous file is
copied to `videos.json.bak`, then `rename(2)` swaps it in — so a crash mid-write cannot leave a
truncated `videos.json`. Both files are `0600`. A second write arriving while one is in flight is
answered `409` instead of being queued. A corrupt `videos.json` is reported on `/health`
(`corrupt: true`) and the server serves an empty list rather than overwriting it.

The server binds to `127.0.0.1` by default. There is no authentication: anyone who can reach the
port can read and change the list, so keep it on loopback or behind your own proxy/auth if it is
exposed.

## Adding videos

Paste anything of these shapes into the add box — the ID is extracted for you:

```
AbCd1234xyz                                  bare ID
https://skiv.com/v/AbCd1234xyz               page URL
https://skiv.com/embed/AbCd1234xyz           embed URL
https://muse.ai/embed/AbCd1234xyz            embed URL
https://skiv.com/videos/AbCd1234xyz?t=12     marker + query stripped
```

An explicit host in the dropdown overrides detection; on **Auto** the hostname decides, and a bare
ID falls back to `skiv.com` with a warning. **Bulk add** takes one URL or ID per line and reports
`added · duplicate · unreadable`.

## Embed options

Per video, with global defaults behind **Defaults** in the header. Only what skiv documents is
stored or emitted — nothing else is invented:

| Option | iframe snippet | script snippet |
|---|---|---|
| `autoplay` | `autoplay=1` | `data-autoplay="1"` |
| `loop` | `loop=1` | `data-loop="1"` |
| `muted` | `volume=0` | `data-volume="0"` |
| `logo` (off) | `logo=0` | `data-logo="0"` |
| `search` (off) | `search=0` | `data-search="0"` |
| `title` (off) | `title=0` | `data-title="0"` |
| `controls` (off) | `style=no-controls` | `data-controls` list |
| `subtitles` | `subtitles=auto` | `data-subtitles="auto"` |
| `share` | `share=1` | `data-share="1"` |
| `resume` | `resume=1` | `data-resume="1"` |
| `start` (s) | `start=N` | `data-start="N"` |
| width | iframe `width` / CSS | `data-width` |

Each option has a fixed meaning, so a snippet only carries the non-default ones and the player's
own default applies otherwise. A per-video value overrides the default; **Use defaults** clears the
override. Width accepts `100%` or `120`–`3840` px and is inherited from the defaults when blank.
Aspect ratio (16:9 / 4:5 / 1:1 / 9:16) is presentation only — it changes the frame, never the video.

**Copy iframe** produces a plain `<iframe src="https://skiv.com/embed/ID?...">`. **Copy script**
produces the `<div class="skiv-video-player" data-video="ID" …>` element plus
`https://skiv.com/static/js/embed-player.min.js`, loaded once per page.

## Collection embed

The **Collection** panel at the top drives skiv's searchable collection player. Set the collection
id (bare id or an `…/embed-collection/<id>` URL), view, size, style, sort and the search / toolbar /
autoplay flags, then:

- **Copy collection iframe** — `https://skiv.com/embed-collection/<id>?view=…`, no script needed.
  The in-page preview under the panel is this iframe.
- **Copy collection script** — the `SkivCollection` initialiser plus
  `https://skiv.com/static/js/embed-search.min.js`.
- **Copy playlist script** — one `data-playlist` player for the listed video ids.
- **Open live preview** — `collection-preview.html?scid=…` in a new tab, which runs the real
  `SkivCollection` so you can see the grid, search and player before pasting anything.

`embed-search.min.js` **contains the player**. Never load it and `embed-player.min.js` on the same
page — that is why the harness's own CSP (`script-src 'self'`) lets the admin page load no
third-party script at all, and the live preview lives on its own page with its own strict policy.

The collection must be Public, Unlisted or Hidden on skiv; a private one answers nothing.

## muse.ai cannot be embedded

muse.ai answers `X-Frame-Options: SAMEORIGIN` and a CSP with `frame-ancestors 'self'`, so an
`<iframe>` of a muse.ai URL renders a refusal in every browser. Muse entries are therefore kept as
**launch links** — the card shows a labelled tile that explains why and opens the video in a new
tab. The entry, its title, group and options are still stored and exported like any other.

## Import / export

**Export** downloads the whole state (`{ v, updatedAt, defaults, collection, videos }`) as
`muse-harness-<date>.json`. **Import** merges a file of that shape, dedupes by host+ID, adopts the
file's defaults and collection settings and reports how many were added. Any other shape is
rejected without touching the current list.

## Responsive

Measured at 360×640, 390×844, 414×896, 1440×900 and 1920×1080 with Chrome headless: no horizontal
overflow at any width, ≥20 px gutter under 480 px, 44 px touch targets under 620 px, and the 9:16
frame capped at `70vh` so a vertical video fits a TV. Append `?diag=1` to any URL to print the
measured `{ vp, cw, sw, overflow, gutterL, gutterR, cards, shown, mode }` into a fixed overlay —
that is how the numbers above were read.

## Files that are state, not source

`videos.json` is the server-mode list and `videos.json.bak` its previous version; `.videos.json.*.tmp`
is a write in flight. All three are runtime state. If this directory is tracked in git you probably
want `videos.json` untracked once it holds real entries, and `*.bak` / `*.tmp` ignored (the
`.gitignore` in this folder already covers the latter two).
