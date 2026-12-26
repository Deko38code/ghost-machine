'use strict';

const specs = require('./specs');
const { normalizeFormFactor } = require('./formfactors');

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) '
  + 'Chrome/131.0.0.0 Safari/537.36';
const MAX_BYTES = 6 * 1024 * 1024;

// Brands whose spec pages are publicly readable without a bot challenge.
// Retailers (Amazon/Newegg/B&H/Micro Center) sit behind Cloudflare/Akamai and
// return 403 to plain HTTP — those go through deep links instead of scraping.
const VENDOR_ENTRYPOINTS = {
  corsair: [
    'https://www.corsair.com/us/en/c/pc-cases',
    'https://www.corsair.com/us/en/c/pc-components/power-supplies',
    'https://www.corsair.com/us/en/c/pc-components/cooling',
  ],
  'lian-li': ['https://lian-li.com/product-category/pc-cases/'],
  fractal: [
    'https://www.fractal-design.com/products/cases/',
    'https://www.fractal-design.com/products/cooling/',
  ],
  phanteks: ['https://phanteks.com/cases/', 'https://phanteks.com/cooling/'],
  nzxt: ['https://nzxt.com/collection/cases'],
  gigabyte: ['https://www.gigabyte.com/Motherboard'],
  asus: ['https://www.asus.com/motherboards-components/motherboards/'],
  msi: ['https://www.msi.com/Motherboards'],
  asrock: ['https://www.asrock.com/mb/index.us.asp'],
  montech: ['https://www.montechpc.com/case'],
  thermalake: ['https://www.thermaltake.com/cases.html'],
  bequiet: ['https://www.bequiet.com/en/case'],
  deepcool: ['https://www.deepcool.com/products/Cases/'],
  silverstone: ['https://www.silverstonetek.com/en/product/computer-chassis/'],
  rosewill: ['https://www.rosewill.com/collections/computer-cases'],
};

async function fetchPage(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 20000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': opts.userAgent || UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
      },
    });
    const buf = await res.arrayBuffer();
    const html = Buffer.from(buf.slice(0, MAX_BYTES)).toString('utf8');
    return { ok: res.ok, status: res.status, url: res.url || url, html };
  } catch (err) {
    return { ok: false, status: 0, url, html: '', error: err.name === 'AbortError' ? 'timeout' : err.message };
  } finally {
    clearTimeout(timer);
  }
}

/** Pull every same-site product-looking link out of a listing page. */
function extractLinks(html, baseUrl, filter) {
  const out = new Set();
  let origin;
  try { origin = new URL(baseUrl).origin; } catch { return []; }
  const re = /href\s*=\s*["']([^"'#?]+)["']/gi;
  let m;
  while ((m = re.exec(html))) {
    let href = m[1];
    if (href.startsWith('//')) href = 'https:' + href;
    if (href.startsWith('/')) href = origin + href;
    if (!href.startsWith(origin)) continue;
    if (/\.(jpg|jpeg|png|webp|svg|gif|css|js|pdf|zip|ico|woff2?)$/i.test(href)) continue;
    if (filter && !filter(href)) continue;
    out.add(href.replace(/\/$/, ''));
  }
  return [...out];
}

function titleOf(html) {
  const m = html.match(/<title[^>]*>([\s\S]{1,220}?)<\/title>/i);
  if (!m) return null;
  return specs.htmlToText(m[1]).replace(/\s*[|–—-]\s*(official|specs?|specifications?).*$/i, '').trim();
}

function ogTitle(html) {
  const m = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{2,200})["']/i);
  return m ? specs.htmlToText(m[1]).trim() : null;
}

function brandFromUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    const label = host.split('.')[0];
    const map = {
      'lian-li': 'Lian Li',
      corsair: 'Corsair',
      fractal: 'Fractal Design',
      'fractal-design': 'Fractal Design',
      nzxt: 'NZXT',
      phanteks: 'Phanteks',
      gigabyte: 'GIGABYTE',
      asus: 'ASUS',
      msi: 'MSI',
      asrock: 'ASRock',
      montechpc: 'Montech',
      montech: 'Montech',
      thermaltake: 'Thermaltake',
      bequiet: 'be quiet!',
      deepcool: 'DeepCool',
      silverstonetek: 'SilverStone',
      rosewill: 'Rosewill',
    };
    return map[label] || (label.charAt(0).toUpperCase() + label.slice(1));
  } catch {
    return null;
  }
}

/** Best-effort model name out of a product URL or page title. */
function modelFrom(url, html) {
  const t = ogTitle(html) || titleOf(html);
  if (t) {
    const cleaned = t
      .replace(/\b(tempered glass|mid-tower|mid tower|full tower|mini-itx|micro-atx|atx case|computer case|pc case|gaming case)\b/gi, ' ')
      .replace(/\b(motherboard\s+)?specifications?\b/gi, ' ')
      .replace(/\((?:rev\.?|revision)[^)]*\)/gi, ' ')
      .replace(/\bmotherboard\b/gi, ' ')
      .replace(/\s*[–—|]\s*.*$/, '')
      .replace(/\s+-\s+.*$/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (cleaned.length >= 3) return cleaned.slice(0, 80);
  }
  try {
    const seg = new URL(url).pathname.split('/').filter(Boolean).pop();
    return seg ? seg.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : null;
  } catch {
    return null;
  }
}

function detectKind(url, html) {
  const hay = `${url} ${(titleOf(html) || '')}`.toLowerCase();
  if (/psu|power-supply|power supply|smps/.test(hay)) return 'psu';
  if (/cooler|aio|liquid-cooling|air-cooling|heatsink/.test(hay)) return 'cooler';
  if (/graphics-card|gpu|rtx|radeon|geforce/.test(hay)) return 'gpu';
  if (/motherboard|\/mb\/|mainboard/.test(hay)) return 'board';
  return 'case';
}

/**
 * Harvest one product page.
 * Returns a normalised draft record complete with provenance.
 */
async function harvestUrl(url, opts = {}) {
  const page = await fetchPage(url, opts);
  if (!page.ok) {
    return { ok: false, url, status: page.status, error: page.error || `HTTP ${page.status}` };
  }
  const cv = specs.extractCodeValuePairs(page.html);
  const text = specs.htmlToText(page.html);
  const tp = specs.extractTextPairs(text);

  // Merge: code/value pairs win over loose text pairs.
  const map = new Map();
  for (const [k, v] of tp) map.set(k, v);
  for (const [k, v] of cv) map.set(k, v);

  const kind = opts.kind || detectKind(url, page.html);
  const brand = opts.brand || brandFromUrl(url);
  const model = opts.model || modelFrom(url, page.html);
  const normalised = kind === 'case'
    ? specs.normaliseCaseSpecs(map, page.url)
    : kind === 'board'
      ? specs.normaliseBoardSpecs(map, page.url)
      : specs.normalisePartSpecs(kind, map, page.url);

  const filled = Object.keys(normalised).filter((k) => !['sourceUrl', 'fetchedAt'].includes(k));
  const ff = kind === 'board'
    ? (normalised.formFactor || normalizeFormFactor(map.get('Form Factor')) || specs.guessFormFactor(model))
    : null;

  return {
    ok: true,
    kind,
    brand,
    model,
    id: specs.deriveId(brand, model),
    sourceUrl: page.url,
    method: cv.size ? 'embedded-spec-json' : 'text-spec-table',
    pairCount: map.size,
    specFieldsFound: filled.length,
    record: {
      ...normalised,
      ...(ff ? { formFactor: ff } : {}),
      brand,
      model,
      kind,
      sourceUrl: page.url,
      harvestedAt: new Date().toISOString(),
      confidence: filled.length >= 4 ? 'verified' : filled.length ? 'partial' : 'no-specs',
    },
    specMap: Object.fromEntries([...map].slice(0, 200)),
  };
}

/** Crawl a brand's listing pages and harvest every product we can reach. */
async function harvestBrand(brand, opts = {}) {
  const key = String(brand).toLowerCase().replace(/\s+/g, '');
  const entries = VENDOR_ENTRYPOINTS[key] || [`https://www.google.com/search?q=${encodeURIComponent(brand + ' pc case')}`];
  const limit = opts.limit || 12;
  const log = [];
  const found = [];

  for (const entry of entries) {
    const page = await fetchPage(entry, opts);
    log.push({ step: 'listing', url: entry, status: page.status, ok: page.ok });
    if (!page.ok) continue;
    const links = extractLinks(page.html, page.url, (href) =>
      /\/(product|p)\//i.test(href) || /\/(p|product)\//i.test(href) || /\/[a-z0-9-]{4,}\/?$/i.test(href));
    for (const link of links) {
      if (found.length >= limit) break;
      if (found.includes(link)) continue;
      found.push(link);
    }
    if (found.length >= limit) break;
  }

  const products = [];
  for (const link of found) {
    if (products.length >= limit) break;
    const r = await harvestUrl(link, opts);
    log.push({ step: 'product', url: link, status: r.status || 200, ok: r.ok, fields: r.specFieldsFound });
    if (r.ok) products.push(r);
  }
  return { brand, discovered: found.length, products, log };
}

/** Free-text product lookup without a search API: brand site search endpoints. */
const SEARCH_ENDPOINTS = {
  corsair: (q) => `https://www.corsair.com/us/en/search?q=${encodeURIComponent(q)}`,
  fractal: (q) => `https://www.fractal-design.com/?s=${encodeURIComponent(q)}`,
  'lian-li': (q) => `https://lian-li.com/?s=${encodeURIComponent(q)}`,
  nzxt: (q) => `https://nzxt.com/search?q=${encodeURIComponent(q)}`,
  rosewill: (q) => `https://www.rosewill.com/search?q=${encodeURIComponent(q)}`,
};

async function searchVendor(vendor, query, opts = {}) {
  const key = String(vendor).toLowerCase().replace(/\s+/g, '');
  const build = SEARCH_ENDPOINTS[key];
  if (!build) return { ok: false, vendor, error: 'no search adapter for this vendor', candidates: [] };
  const url = build(query);
  const page = await fetchPage(url, opts);
  if (!page.ok) return { ok: false, vendor, status: page.status, error: `HTTP ${page.status}`, candidates: [] };
  const links = extractLinks(page.html, page.url, (h) => /\/(p|product)\//i.test(h)).slice(0, 10);
  return { ok: true, vendor, url, candidates: links };
}

module.exports = {
  fetchPage,
  harvestUrl,
  harvestBrand,
  searchVendor,
  extractLinks,
  VENDOR_ENTRYPOINTS,
  UA,
};
