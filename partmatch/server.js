'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const store = require('./lib/store');
const fit = require('./lib/fit');
const deals = require('./lib/deals');
const agent = require('./lib/agent');
const harvest = require('./lib/harvest');
const specs = require('./lib/specs');
const { FORM_FACTORS, normalizeFormFactor } = require('./lib/formfactors');

const PORT = parseInt(process.env.PORT || '4177', 10);
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const VERSION = '1.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

// ------------------------------------------------------------------ helpers
function json(res, status, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function readBody(req, limit = 1024 * 512) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (err) { reject(new Error('invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  rel = path.normalize(rel).replace(/^(\.\.[/\\])+/, '');
  const file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR)) return json(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, data) => {
    if (err) {
      // Single-page app: unknown paths fall back to index.html
      if (path.extname(file) === '') {
        return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (e2, idx) => {
          if (e2) return json(res, 404, { error: 'not found' });
          res.writeHead(200, { 'Content-Type': MIME['.html'] });
          res.end(idx);
        });
      }
      return json(res, 404, { error: 'not found' });
    }
    const ext = path.extname(file);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    });
    res.end(data);
  });
}

function matches(haystack, needle) {
  return String(haystack || '').toLowerCase().includes(String(needle).toLowerCase());
}

// ------------------------------------------------------------------- routes
const routes = [];
function route(method, pattern, handler) {
  routes.push({ method, pattern, handler });
}

route('GET', /^\/api\/health$/, (req, res) => {
  json(res, 200, {
    ok: true,
    service: 'partmatch',
    version: VERSION,
    uptimeSec: Math.round(process.uptime()),
    data: store.stats(),
    adapters: deals.adapterStatus(),
  });
});

route('GET', /^\/api\/stats$/, (req, res) => {
  const cases = store.all('cases');
  const byConfidence = {};
  for (const c of cases) byConfidence[c.confidence || 'unknown'] = (byConfidence[c.confidence || 'unknown'] || 0) + 1;
  json(res, 200, {
    counts: store.stats(),
    casesByConfidence: byConfidence,
    formFactors: Object.values(FORM_FACTORS).map((f) => ({
      id: f.id, label: f.label, rearEdgeMm: f.rearEdgeMm, depthMm: f.depthMm, holes: f.holes,
    })),
    adapters: deals.adapterStatus(),
    retailers: deals.RETAILERS.length,
  });
});

route('GET', /^\/api\/boards$/, (req, res, _m, url) => {
  const q = url.searchParams.get('q');
  let rows = store.all('boards');
  if (q) rows = rows.filter((b) => matches(`${b.brand} ${b.model}`, q));
  rows = rows
    .slice()
    .sort((a, b) => String(a.brand).localeCompare(String(b.brand)) || String(a.model).localeCompare(String(b.model)));
  json(res, 200, { count: rows.length, boards: rows });
});

route('GET', /^\/api\/cases$/, (req, res, _m, url) => {
  const q = url.searchParams.get('q');
  const ff = normalizeFormFactor(url.searchParams.get('formFactor') || '');
  let rows = store.all('cases');
  if (q) rows = rows.filter((c) => matches(`${c.brand} ${c.model}`, q));
  if (ff) rows = rows.filter((c) => fit.normalizeSupported(c).includes(ff));
  const limit = parseInt(url.searchParams.get('limit') || '100', 10);
  json(res, 200, { count: rows.length, cases: rows.slice(0, limit) });
});

route('GET', /^\/api\/parts\/(gpus|coolers|psus)$/, (req, res, m) => {
  json(res, 200, { kind: m[1], items: store.all(m[1]) });
});

route('POST', /^\/api\/fit$/, async (req, res) => {
  const body = await readBody(req);
  const boardRes = await agent.resolveBoard(body.board || body);
  if (!boardRes.board) return json(res, 400, { error: boardRes.error || 'no board' });
  const build = agent.resolveBuild(body.build || body);
  let caseObj = null;
  if (body.caseId) caseObj = store.find('cases', body.caseId);
  else if (body.case) caseObj = body.case;
  if (!caseObj) return json(res, 400, { error: 'pass caseId or case' });
  const result = fit.evaluate(boardRes.board, caseObj, build, body.fit || {});
  json(res, 200, { board: boardRes.board, boardConfidence: boardRes.confidence, build, case: caseObj, fit: result });
});

route('POST', /^\/api\/match$/, async (req, res) => {
  const body = await readBody(req);
  const out = await agent.run({ ...body, liveDeals: false }, { strict: body.strict });
  json(res, out.ok ? 200 : 400, out);
});

route('POST', /^\/api\/agent\/run$/, async (req, res) => {
  const body = await readBody(req);
  const out = await agent.run(body, { strict: body.strict });
  json(res, out.ok ? 200 : 400, out);
});

// Server-sent events so the UI can show the agent working step by step.
route('GET', /^\/api\/agent\/stream$/, async (req, res, _m, url) => {
  const q = Object.fromEntries(url.searchParams.entries());
  const payload = {
    board: {
      model: q.board || q.model || undefined,
      formFactor: q.formFactor || undefined,
      url: q.boardUrl || undefined,
    },
    build: agent.parseBuildText(q.build || ''),
    budgetUsd: q.budget ? parseInt(q.budget, 10) : undefined,
    regions: q.regions ? q.regions.split(',') : ['US'],
    liveDeals: q.liveDeals === '1' || q.live === '1',
    limit: q.limit ? parseInt(q.limit, 10) : 8,
  };
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  send('start', { at: new Date().toISOString(), input: payload });
  try {
    const out = await agent.run(payload);
    for (const t of (out.trace || [])) send('step', t);
    send('result', out);
  } catch (err) {
    send('error', { error: err.message });
  }
  send('done', { at: new Date().toISOString() });
  res.end();
});

route('GET', /^\/api\/deals\/adapters$/, (req, res) => {
  json(res, 200, { adapters: deals.adapterStatus() });
});

route('GET', /^\/api\/deals\/links$/, (req, res, _m, url) => {
  const q = url.searchParams.get('q');
  if (!q) return json(res, 400, { error: 'q required' });
  const regions = url.searchParams.get('regions');
  const links = deals.links(q, { regions: regions ? regions.split(',') : null });
  json(res, 200, { query: q, count: links.length, links });
});

route('GET', /^\/api\/deals\/live$/, async (req, res, _m, url) => {
  const q = url.searchParams.get('q');
  if (!q) return json(res, 400, { error: 'q required' });
  const out = await deals.liveOffers(q, { limit: 12 });
  json(res, 200, out);
});

route('POST', /^\/api\/harvest$/, async (req, res) => {
  const body = await readBody(req);
  if (!body.url) return json(res, 400, { error: 'url required' });
  const r = await harvest.harvestUrl(body.url, { kind: body.kind });
  if (!r.ok) return json(res, 502, { error: r.error || `HTTP ${r.status}`, url: body.url });
  if (body.save) {
    const bucket = r.kind === 'case' ? 'cases' : r.kind === 'board' ? 'boards' : `${r.kind}s`;
    const rec = r.kind === 'case' ? specs.saneCaseRecord({ id: r.id, ...r.record }) : { id: r.id, ...r.record };
    store.upsert(bucket, rec);
    r.saved = { bucket, id: rec.id };
  }
  json(res, 200, r);
});

route('POST', /^\/api\/cases$/, async (req, res) => {
  const body = await readBody(req);
  if (!body.id || !body.model) return json(res, 400, { error: 'id and model required' });
  const rec = specs.saneCaseRecord(body);
  store.upsert('cases', rec);
  json(res, 200, { ok: true, case: rec });
});

route('POST', /^\/api\/cases\/([^/]+)\/rearpanel$/, async (req, res, m) => {
  const body = await readBody(req);
  const existing = store.find('cases', m[1]);
  if (!existing) return json(res, 404, { error: 'case not found' });
  const rearPanel = {
    style: body.style || existing.rearPanel?.style || null,
    topOverhangMm: body.topOverhangMm != null ? Number(body.topOverhangMm) : (existing.rearPanel?.topOverhangMm ?? null),
    clearDepthTopIoMm: body.clearDepthTopIoMm != null ? Number(body.clearDepthTopIoMm) : (existing.rearPanel?.clearDepthTopIoMm ?? null),
    measuredBy: body.measuredBy || 'owner',
    measuredAt: new Date().toISOString(),
  };
  const updated = store.upsert('cases', { id: m[1], rearPanel });
  json(res, 200, { ok: true, case: updated });
});

route('POST', /^\/api\/boards$/, async (req, res) => {
  const body = await readBody(req);
  if (!body.id || !body.model) return json(res, 400, { error: 'id and model required' });
  store.upsert('boards', body);
  json(res, 200, { ok: true, board: body });
});

route('GET', /^\/api\/export$/, (req, res) => {
  json(res, 200, {
    exportedAt: new Date().toISOString(),
    cases: store.all('cases'),
    boards: store.all('boards'),
    gpus: store.all('gpus'),
    coolers: store.all('coolers'),
    psus: store.all('psus'),
  });
});

// ------------------------------------------------------------------ dispatch
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  if (!pathname.startsWith('/api/')) return serveStatic(req, res, pathname);

  const method = req.method === 'HEAD' ? 'GET' : req.method;
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = pathname.match(r.pattern);
    if (!m) continue;
    try {
      await r.handler(req, res, m, url);
    } catch (err) {
      console.error(`[partmatch] ${req.method} ${pathname} -> ${err.stack || err.message}`);
      if (!res.headersSent) json(res, 500, { error: err.message });
    }
    return;
  }
  json(res, 404, { error: 'not found', path: pathname });
});

if (require.main === module) {
  server.listen(PORT, HOST, () => {
    console.log(`[partmatch] v${VERSION} listening on http://${HOST}:${PORT}`);
    console.log(`[partmatch] data: ${store.DATA_DIR} ${JSON.stringify(store.stats())}`);
    const adapters = deals.adapterStatus();
    const live = Object.entries(adapters).filter(([, a]) => a.configured).map(([k]) => k);
    console.log(`[partmatch] live price adapters: ${live.length ? live.join(', ') : 'none configured (link-out only)'}`);
  });
}

module.exports = server;
