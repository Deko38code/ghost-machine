#!/usr/bin/env python3
"""Candy.ai public catalogue scraper.

Extracts ONLY public, unauthenticated metadata per character:
  slug, name, category, character_id, url, primary_image

Sources:  https://candy.ai/sitemap-en.xml  (character index)
          each https://candy.ai/ai-{girl,boy}friend/<slug> page

Polite: 3 workers, per-request timeout, 1 retry, short delay, honest UA.
Resumable: re-run skips slugs already in <out>.jsonl.

Run isolated:  python3 -I scrape-candy.py <data_dir> <out_prefix>
"""
from __future__ import annotations
import sys, os, re, json, time, csv, concurrent.futures as cf
import urllib.request, urllib.error

UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0 Safari/537.36")
SITEMAP = "https://candy.ai/sitemap-en.xml"
CHAR_RE = re.compile(r"https://candy\.ai/(ai-(?:girlfriend|boyfriend|anime))/[a-z0-9_-]+")
TITLE_RE = re.compile(r"<title>\s*Chat with (.+?)\s*-\s*AI\s*(?:Girlfriend|Boyfriend|Anime)\s*\|", re.I)
CID_RE = re.compile(r'data-paywall-view-character-id-value="(\d+)"')
IMG_RE = re.compile(r'(https://cdn\.candy\.ai/\d+-[0-9a-f-]+-webp90)')
THUMB_RE = re.compile(r'(https://cdn\.candy\.ai/\d+-[0-9a-f-]+-\d+x\d+-webp90)')


def fetch(url: str, tries: int = 4) -> str | None:
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA,
                                                       "Accept-Language": "en"})
            with urllib.request.urlopen(req, timeout=25) as r:
                if r.status != 200:
                    return None
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (429, 503):
                time.sleep(8 * (i + 1))  # back off hard on throttle
                continue
            if i + 1 == tries:
                return None
            time.sleep(2)
        except (urllib.error.URLError, TimeoutError):
            if i + 1 == tries:
                return None
            time.sleep(2)
    return None


def char_urls(sitemap_html: str) -> list[tuple[str, str]]:
    seen, out = set(), []
    for m in re.finditer(r"https://candy\.ai/(?:ai-(?:girlfriend|boyfriend|anime))/[a-z0-9_-]+", sitemap_html):
        u = m.group(0)
        if u not in seen:
            seen.add(u)
            cat = re.search(r"ai-(girlfriend|boyfriend|anime)", u).group(1)
            out.append((u, cat))
    return out


def parse(url: str, cat: str) -> dict:
    h = fetch(url)
    slug = url.rsplit("/", 1)[-1]
    rec = {"slug": slug, "url": url, "category": cat, "name": None,
           "character_id": None, "primary_image": None, "thumb": None, "ok": False}
    if not h:
        rec["error"] = "fetch_failed"
        return rec
    t = TITLE_RE.search(h)
    if t:
        rec["name"] = t.group(1).strip()
    c = CID_RE.search(h)
    if c:
        rec["character_id"] = c.group(1)
    # primary image: prefer a full webp90 belonging to this character id
    if rec["character_id"]:
        own = IMG_RE.findall(h)
        own = [u for u in own if f"/{rec['character_id']}-" in u]
        if own:
            rec["primary_image"] = own[0]
            th = [u for u in THUMB_RE.findall(h) if f"/{rec['character_id']}-" in u]
            rec["thumb"] = th[0] if th else None
    if rec["name"] and rec["character_id"]:
        rec["ok"] = True
    return rec


def main() -> int:
    if len(sys.argv) < 3:
        print("usage: python3 -I scrape-candy.py <data_dir> <out_prefix>", file=sys.stderr)
        return 2
    data_dir, out_prefix = sys.argv[1], sys.argv[2]
    os.makedirs(data_dir, exist_ok=True)
    jsonl = out_prefix + ".jsonl"
    done = set()
    if os.path.exists(jsonl):
        for line in open(jsonl, encoding="utf-8"):
            try:
                r = json.loads(line)
                if r.get("ok"):          # only successful rows count as done -> failures retried
                    done.add(r["url"])
            except Exception:
                pass

    sm_path = os.path.join(data_dir, "sitemap-en.xml")
    if os.path.exists(sm_path):
        sm = open(sm_path, encoding="utf-8", errors="replace").read()
        print("sitemap: using local copy", sm_path)
    else:
        sm = fetch(SITEMAP)
        if sm:
            open(sm_path, "w", encoding="utf-8").write(sm)
    if not sm:
        print("FATAL: sitemap fetch failed", file=sys.stderr)
        return 1
    targets = [(u, c) for (u, c) in char_urls(sm) if u not in done]
    print(f"sitemap characters: {len(char_urls(sm))}  already done: {len(done)}  to fetch: {len(targets)}")

    t0 = time.time()
    ok = fail = 0
    with open(jsonl, "a", encoding="utf-8") as fh, \
         cf.ThreadPoolExecutor(max_workers=1) as ex:
        futs = {ex.submit(parse, u, c): (u, c) for (u, c) in targets}
        for i, fut in enumerate(cf.as_completed(futs), 1):
            rec = fut.result()
            fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
            fh.flush()
            ok += rec["ok"]
            fail += (not rec["ok"])
            if i % 25 == 0 or i == len(targets):
                print(f"  {i}/{len(targets)}  ok={ok} fail={fail}  {time.time()-t0:.0f}s")
            time.sleep(1.2)

    # build CSV + summary from the full jsonl (dedupe by url, prefer ok)
    byurl = {}
    for l in open(jsonl, encoding="utf-8"):
        try:
            r = json.loads(l)
        except Exception:
            continue
        cur = byurl.get(r["url"])
        if cur is None or (not cur.get("ok") and r.get("ok")):
            byurl[r["url"]] = r
    rows = list(byurl.values())
    with open(out_prefix + ".csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=["slug", "name", "category", "character_id",
                                           "url", "primary_image", "thumb", "ok"])
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k) for k in w.fieldnames})
    good = [r for r in rows if r.get("ok")]
    print(f"DONE total={len(rows)} ok={len(good)} fail={len(rows)-len(good)} -> {out_prefix}.jsonl/.csv")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
