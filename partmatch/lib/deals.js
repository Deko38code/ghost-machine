'use strict';

/**
 * Deal + product discovery.
 *
 * Two layers, deliberately separated so the UI can be honest:
 *
 *  1. LINK LAYER (always available, zero credentials)
 *     Deep search links into every major retailer, built from the product name.
 *     Amazon / Newegg / B&H / Micro Center / eBay all sit behind bot protection
 *     that returns 403 to plain HTTP, so scraping them is not a thing we fake —
 *     we hand the user a precise, pre-filled link instead.
 *
 *  2. PRICE LAYER (per-adapter, opt-in)
 *     Real live pricing needs one of: eBay Browse API, Rainforest (Amazon),
 *     SerpAPI (Google Shopping), Best Buy API. Each adapter activates only when
 *     its key exists in the environment. Unconfigured adapters report
 *     `not_configured` with the exact variable name — never a fake price.
 */

const RETAILERS = [
  // United States
  { id: 'amazon', name: 'Amazon', region: 'US', currency: 'USD',
    url: (q) => `https://www.amazon.com/s?k=${enc(q)}` },
  { id: 'newegg', name: 'Newegg', region: 'US', currency: 'USD',
    url: (q) => `https://www.newegg.com/p/pl?d=${enc(q)}` },
  { id: 'microcenter', name: 'Micro Center', region: 'US', currency: 'USD',
    url: (q) => `https://www.microcenter.com/search/search_results.aspx?Ntt=${enc(q)}` },
  { id: 'bh', name: 'B&H Photo', region: 'US', currency: 'USD',
    url: (q) => `https://www.bhphotovideo.com/c/search?q=${enc(q)}` },
  { id: 'bestbuy', name: 'Best Buy', region: 'US', currency: 'USD',
    url: (q) => `https://www.bestbuy.com/site/searchpage.jsp?st=${enc(q)}` },
  { id: 'walmart', name: 'Walmart', region: 'US', currency: 'USD',
    url: (q) => `https://www.walmart.com/search?q=${enc(q)}` },
  { id: 'ebay', name: 'eBay', region: 'US', currency: 'USD',
    url: (q) => `https://www.ebay.com/sch/i.html?_nkw=${enc(q)}` },
  { id: 'pcpartpicker', name: 'PCPartPicker', region: 'US', currency: 'USD',
    url: (q) => `https://pcpartpicker.com/search/?q=${enc(q)}` },

  // United Kingdom
  { id: 'scan', name: 'Scan UK', region: 'UK', currency: 'GBP',
    url: (q) => `https://www.scan.co.uk/search?q=${enc(q)}` },
  { id: 'ccl', name: 'CCL Online', region: 'UK', currency: 'GBP',
    url: (q) => `https://www.cclonline.com/search/?q=${enc(q)}` },
  { id: 'overclockers', name: 'Overclockers UK', region: 'UK', currency: 'GBP',
    url: (q) => `https://www.overclockers.co.uk/search?sSearch=${enc(q)}` },
  { id: 'ebuyer', name: 'Ebuyer', region: 'UK', currency: 'GBP',
    url: (q) => `https://www.ebuyer.com/search?q=${enc(q)}` },

  // EU
  { id: 'caseking', name: 'Caseking (DE)', region: 'EU', currency: 'EUR',
    url: (q) => `https://www.caseking.de/en/search?sSearch=${enc(q)}` },
  { id: 'mindfactory', name: 'Mindfactory (DE)', region: 'EU', currency: 'EUR',
    url: (q) => `https://www.mindfactory.de/search_result.php?search_query=${enc(q)}` },
  { id: 'alternate', name: 'Alternate (DE)', region: 'EU', currency: 'EUR',
    url: (q) => `https://www.alternate.de/listing.xhtml?q=${enc(q)}` },
  { id: 'megekko', name: 'Megekko (NL)', region: 'EU', currency: 'EUR',
    url: (q) => `https://www.megekko.nl/zoeken.html?q=${enc(q)}` },

  // Canada / Australia
  { id: 'canadacomputers', name: 'Canada Computers', region: 'CA', currency: 'CAD',
    url: (q) => `https://www.canadacomputers.com/en/search?s=${enc(q)}` },
  { id: 'memoryexpress', name: 'Memory Express', region: 'CA', currency: 'CAD',
    url: (q) => `https://www.memoryexpress.com/Search/Products?Search=${enc(q)}` },
  { id: 'pccg', name: 'PC Case Gear (AU)', region: 'AU', currency: 'AUD',
    url: (q) => `https://www.pccasegear.com/search?q=${enc(q)}` },
  { id: 'scorptec', name: 'Scorptec (AU)', region: 'AU', currency: 'AUD',
    url: (q) => `https://www.scorptec.com.au/search?query=${enc(q)}` },
];

function enc(s) { return encodeURIComponent(String(s).trim()); }

function retailerUrl(retailer, query) {
  try { return retailer.url(query); } catch { return null; }
}

/**
 * Build the link set for a product. `name` should already be the shopping query
 * (brand + model), and `sku` is used when a vendor part number exists.
 */
function links(name, opts = {}) {
  const query = [opts.brand, name || opts.model, opts.sku].filter(Boolean).join(' ').trim()
    || String(name || opts.model || '').trim();
  if (!query) return [];
  const regions = opts.regions || null;
  return RETAILERS
    .filter((r) => !regions || regions.includes(r.region))
    .map((r) => ({
      retailer: r.id,
      name: r.name,
      region: r.region,
      currency: r.currency,
      url: retailerUrl(r, query),
    }))
    .filter((l) => l.url);
}

function adapterStatus() {
  const has = (k) => Boolean(process.env[k] && String(process.env[k]).trim());
  return {
    ebay: {
      configured: has('EBAY_CLIENT_ID') && has('EBAY_CLIENT_SECRET'),
      needs: ['EBAY_CLIENT_ID', 'EBAY_CLIENT_SECRET'],
      covers: ['eBay'],
    },
    rainforest: {
      configured: has('RAINFOREST_API_KEY'),
      needs: ['RAINFOREST_API_KEY'],
      covers: ['Amazon'],
    },
    serpapi: {
      configured: has('SERPAPI_KEY'),
      needs: ['SERPAPI_KEY'],
      covers: ['Google Shopping (all retailers)'],
    },
    bestbuy: {
      configured: has('BESTBUY_API_KEY'),
      needs: ['BESTBUY_API_KEY'],
      covers: ['Best Buy'],
    },
  };
}

function num(v) {
  const n = parseFloat(String(v ?? '').replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

async function fetchJson(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs || 15000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'partmatch/1.0', ...(opts.headers || {}) },
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* non-JSON error body */ }
    return { ok: res.ok, status: res.status, json, text };
  } catch (err) {
    return { ok: false, status: 0, error: err.name === 'AbortError' ? 'timeout' : err.message };
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- EBAY BROWSE
async function ebaySearch(query, limit = 10) {
  const id = process.env.EBAY_CLIENT_ID;
  const secret = process.env.EBAY_CLIENT_SECRET;
  if (!id || !secret) {
    return { adapter: 'ebay', status: 'not_configured', needs: ['EBAY_CLIENT_ID', 'EBAY_CLIENT_SECRET'], offers: [] };
  }
  const host = process.env.EBAY_ENV === 'sandbox' ? 'https://api.sandbox.ebay.com' : 'https://api.ebay.com';
  const basic = Buffer.from(`${id}:${secret}`).toString('base64');
  let token;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(`${host}/identity/v1/oauth2/token`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials&scope=' + encodeURIComponent('https://api.ebay.com/oauth/api_scope'),
    });
    clearTimeout(timer);
    const json = await res.json();
    token = json.access_token;
  } catch (err) {
    return { adapter: 'ebay', status: 'error', error: err.message, offers: [] };
  }
  if (!token) return { adapter: 'ebay', status: 'error', error: 'no access token', offers: [] };

  const url = `${host}/buy/browse/v1/item_summary/search?q=${enc(query)}&limit=${limit}`
    + `&filter=${enc('buyingOptions:{FIXED_PRICE}')}`;
  const r = await fetchJson(url, {
    timeoutMs: 15000,
    headers: { Authorization: `Bearer ${token}`, 'X-EBAY-C-MARKETPLACE-ID': process.env.EBAY_MARKETPLACE || 'EBAY_US' },
  });
  if (!r.ok || !r.json) {
    return { adapter: 'ebay', status: 'error', error: r.error || `HTTP ${r.status}`, offers: [] };
  }
  const offers = (r.json.itemSummaries || []).map((it) => ({
    source: 'eBay',
    title: it.title,
    price: num(it.price && it.price.value),
    currency: (it.price && it.price.currency) || 'USD',
    url: it.itemWebUrl,
    condition: it.condition,
    shipping: num(it.shippingOptions && it.shippingOptions[0] && it.shippingOptions[0].shippingCost && it.shippingOptions[0].shippingCost.value),
    seller: it.seller && it.seller.username,
  }));
  return { adapter: 'ebay', status: 'live', offers, fetchedAt: new Date().toISOString() };
}

// ----------------------------------------------------------- RAINFOREST (AMZN)
async function rainforestSearch(query) {
  const key = process.env.RAINFOREST_API_KEY;
  if (!key) return { adapter: 'rainforest', status: 'not_configured', needs: ['RAINFOREST_API_KEY'], offers: [] };
  const url = `https://api.rainforestapi.com/request?api_key=${enc(key)}&type=search`
    + `&amazon_domain=amazon.com&search_term=${enc(query)}`;
  const r = await fetchJson(url, { timeoutMs: 25000 });
  if (!r.ok || !r.json) return { adapter: 'rainforest', status: 'error', error: r.error || `HTTP ${r.status}`, offers: [] };
  const offers = (r.json.search_results || []).slice(0, 12).map((it) => ({
    source: 'Amazon',
    title: it.title,
    price: num(it.price && it.price.value),
    currency: (it.price && it.price.currency) || 'USD',
    url: it.link,
    rating: it.rating,
    reviews: it.ratings_total,
    prime: Boolean(it.is_prime),
  }));
  return { adapter: 'rainforest', status: 'live', offers, fetchedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------- SERPAPI GSHOP
async function serpapiSearch(query) {
  const key = process.env.SERPAPI_KEY;
  if (!key) return { adapter: 'serpapi', status: 'not_configured', needs: ['SERPAPI_KEY'], offers: [] };
  const url = `https://serpapi.com/search.json?engine=google_shopping&q=${enc(query)}&api_key=${enc(key)}`;
  const r = await fetchJson(url, { timeoutMs: 25000 });
  if (!r.ok || !r.json) return { adapter: 'serpapi', status: 'error', error: r.error || `HTTP ${r.status}`, offers: [] };
  const offers = (r.json.shopping_results || []).slice(0, 15).map((it) => ({
    source: it.source || 'Google Shopping',
    title: it.title,
    price: num(it.extracted_price ?? it.price),
    currency: 'USD',
    url: it.product_link || it.link,
    rating: it.rating,
    reviews: it.reviews,
  }));
  return { adapter: 'serpapi', status: 'live', offers, fetchedAt: new Date().toISOString() };
}

// ---------------------------------------------------------------- BEST BUY
async function bestbuySearch(query) {
  const key = process.env.BESTBUY_API_KEY;
  if (!key) return { adapter: 'bestbuy', status: 'not_configured', needs: ['BESTBUY_API_KEY'], offers: [] };
  const url = `https://api.bestbuy.com/v1/products((search=${enc(query)}))`
    + `?apiKey=${enc(key)}&format=json&show=name,salePrice,regularPrice,url,sku,onlineAvailability&pageSize=12`;
  const r = await fetchJson(url, { timeoutMs: 15000 });
  if (!r.ok || !r.json) return { adapter: 'bestbuy', status: 'error', error: r.error || `HTTP ${r.status}`, offers: [] };
  const offers = (r.json.products || []).map((it) => ({
    source: 'Best Buy',
    title: it.name,
    price: num(it.salePrice),
    regularPrice: num(it.regularPrice),
    currency: 'USD',
    url: it.url,
    sku: String(it.sku || ''),
    inStock: Boolean(it.onlineAvailability),
  }));
  return { adapter: 'bestbuy', status: 'live', offers, fetchedAt: new Date().toISOString() };
}

const ADAPTERS = {
  ebay: ebaySearch,
  rainforest: rainforestSearch,
  serpapi: serpapiSearch,
  bestbuy: bestbuySearch,
};

/**
 * Run every configured adapter in parallel. Always returns a per-adapter status
 * so the UI can distinguish "no deals found" from "no key configured".
 */
async function liveOffers(query, opts = {}) {
  const names = opts.adapters || ['serpapi', 'rainforest', 'ebay', 'bestbuy'];
  const results = await Promise.all(names.map(async (name) => {
    const fn = ADAPTERS[name];
    if (!fn) return { adapter: name, status: 'unknown_adapter', offers: [] };
    try {
      return await fn(query, opts.limit);
    } catch (err) {
      return { adapter: name, status: 'error', error: err.message, offers: [] };
    }
  }));
  const all = results.flatMap((r) => r.offers || []);
  all.sort((a, b) => {
    const ap = a.price ?? Infinity;
    const bp = b.price ?? Infinity;
    if (ap !== bp) return ap - bp;
    return String(a.title).localeCompare(String(b.title));
  });
  const anyLive = results.some((r) => r.status === 'live');
  return {
    query,
    live: anyLive,
    adapters: results.map((r) => ({ adapter: r.adapter, status: r.status, count: (r.offers || []).length, needs: r.needs, error: r.error })),
    offers: all,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Full deal view for one product: links + best live price if any adapter is up.
 */
async function shop(product, opts = {}) {
  const name = [product.brand, product.model].filter(Boolean).join(' ') || product.name || '';
  const linkSet = links(name, {
    brand: product.brand,
    model: product.model,
    sku: product.sku,
    regions: opts.regions,
  });
  let live = null;
  if (opts.live !== false) {
    live = await liveOffers(name, opts);
  }
  const best = live && live.offers.length ? live.offers[0] : null;
  return {
    product: { id: product.id, brand: product.brand, model: product.model, name },
    links: linkSet,
    live,
    bestOffer: best,
    cheapestKnown: best ? { price: best.price, currency: best.currency, source: best.source, url: best.url } : null,
  };
}

module.exports = {
  RETAILERS,
  links,
  adapterStatus,
  liveOffers,
  shop,
  ebaySearch,
  serpapiSearch,
  rainforestSearch,
  bestbuySearch,
};
