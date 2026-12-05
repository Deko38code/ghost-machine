#!/usr/bin/env node
/* poster.mjs — the 10-minute ad poster.
 *
 * Muse writes the copy (the server's `generate:true` path = museCopy, our own
 * lane), this script posts it to the configured platform(s) and records one
 * ledger line per tick. It is a thin client of our own owner-gated
 * /api/meta-agent/campaign route — the same route `ads.mjs campaign` uses, so
 * the approval gate and the duplicate guard are unchanged.
 *
 *   node poster.mjs           # one tick: rotate product, generate, post
 *   node poster.mjs --dry     # plan only (approved:false), nothing is posted
 *
 * Env (all optional):
 *   ADS_PRODUCTS   comma list of catalog products to rotate (default all four)
 *   ADS_PLATFORMS  comma list of platforms (default telegram)
 *   ADS_LANE       lane preference for the copy lane (default deepseek-key2:
 *                  the ladder's fast lanes; the claude-cli default takes longer
 *                  than the proxy's own timeout, so it is not used for a tick)
 *   ADS_SLOT_MS    rotation slot in ms (default 600000 = 10 min)
 *   ADS_MIN_GAP_MS skip a tick when a post already succeeded inside this window
 *   ADS_TIMEOUT_MS request timeout (default 120000)
 *
 * Never prints, logs or puts the API key in argv (§9, §23, §31).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';

const HOME = os.homedir();
const AGENT_DIR = path.join(HOME, 'ads-agent');
const LOG_DIR = path.join(AGENT_DIR, 'logs');
const JSONL = path.join(LOG_DIR, 'poster.jsonl');
const CRON_LOG = path.join(LOG_DIR, 'poster-cron.log');

const PRODUCTS = String(process.env.ADS_PRODUCTS || 'haksterai,phantomide,rmt,flixchill')
  .split(',').map((s) => s.trim()).filter(Boolean);
const PLATFORMS = String(process.env.ADS_PLATFORMS || 'telegram')
  .split(',').map((s) => s.trim()).filter(Boolean);
const LANE = process.env.ADS_LANE || 'deepseek-key2';
const SLOT_MS = Math.max(60000, Number(process.env.ADS_SLOT_MS) || 600000);
const MIN_GAP_MS = Math.max(0, Number(process.env.ADS_MIN_GAP_MS) || 8 * 60000);
/* Per-platform posting windows (owner-directed 2026-12-06). A platform inside
 * its own window is dropped from this tick; a platform with no entry uses
 * MIN_GAP_MS, so the single-platform behaviour is unchanged. Format:
 *   ADS_PLATFORM_GAPS="meta-page=21600000,telegram=480000"   (ms) */
const PLATFORM_GAPS = (() => {
  const map = {};
  for (const pair of String(process.env.ADS_PLATFORM_GAPS || '').split(',')) {
    const [p, v] = pair.split('=').map((x) => String(x).trim());
    if (p && v && Number.isFinite(Number(v))) map[p] = Math.max(0, Number(v));
  }
  return map;
})();
function gapFor(platform) {
  return Object.prototype.hasOwnProperty.call(PLATFORM_GAPS, platform) ? PLATFORM_GAPS[platform] : MIN_GAP_MS;
}
const TIMEOUT_MS = Math.max(10000, Number(process.env.ADS_TIMEOUT_MS) || 120000);
const DRY = process.argv.includes('--dry');

function loadConfig() {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(path.join(HOME, '.hakster', 'config.json'), 'utf8')); } catch (_) {}
  const base = String(process.env.HAKSTER_URL || cfg.server || 'http://127.0.0.1:3579').replace(/\/+$/, '');
  const key = process.env.HAKSTER_API_KEY || cfg.apiKey || '';
  return { base, key };
}

function request(method, route, body, timeoutMs) {
  const { base, key } = loadConfig();
  return new Promise((resolve) => {
    if (!key) return resolve({ ok: false, error: 'no_hakster_key', detail: '~/.hakster/config.json has no apiKey' });
    let url;
    try { url = new URL(route, base + '/'); } catch (e) { return resolve({ ok: false, error: 'bad_url', detail: e.message }); }
    const mod = url.protocol === 'https:' ? https : http;
    const payload = body === undefined ? null : JSON.stringify(body);
    const headers = { 'x-api-key': key, accept: 'application/json' };
    if (payload) { headers['content-type'] = 'application/json'; headers['content-length'] = Buffer.byteLength(payload); }
    const req = mod.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        let parsed = null;
        try { parsed = data ? JSON.parse(data) : null; } catch (_) { parsed = null; }
        resolve({ httpStatus: res.statusCode, ...(parsed && typeof parsed === 'object' ? parsed : { body: String(data).slice(0, 4000) }) });
      });
    });
    req.on('error', (e) => resolve({ ok: false, error: 'unreachable', detail: e.message }));
    req.setTimeout(timeoutMs, () => { req.destroy(); resolve({ ok: false, error: 'timeout', detail: `no answer within ${timeoutMs}ms` }); });
    if (payload) req.write(payload);
    req.end();
  });
}

/* Rotation is slot-based, not counter-based, so two ticks in the same slot ask
 * for the same product and the duplicate guard is the only thing that can
 * stop a repeat. */
function productForSlot() {
  return PRODUCTS[Math.floor(Date.now() / SLOT_MS) % PRODUCTS.length];
}

function lastPostedAt() {
  try {
    const lines = fs.readFileSync(JSONL, 'utf8').trim().split('\n');
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      let r = null;
      try { r = JSON.parse(lines[i]); } catch (_) { continue; }
      if (r && Array.isArray(r.posted) && r.posted.length) return Date.parse(r.at) || 0;
    }
  } catch (_) {}
  return 0;
}

/* Newest post time per platform, read newest->oldest so the first hit wins. */
function lastPostedByPlatform() {
  const out = {};
  try {
    const lines = fs.readFileSync(JSONL, 'utf8').trim().split('\n');
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      let r = null;
      try { r = JSON.parse(lines[i]); } catch (_) { continue; }
      if (!r || !Array.isArray(r.posted) || !r.posted.length) continue;
      const at = Date.parse(r.at) || 0;
      for (const item of r.posted) {
        const name = item && item.platform;
        if (name && !(name in out)) out[name] = at;
      }
    }
  } catch (_) {}
  return out;
}

function rotateCronLog() {
  try {
    const st = fs.statSync(CRON_LOG);
    if (st.size > 2 * 1024 * 1024) fs.renameSync(CRON_LOG, CRON_LOG + '.1');
  } catch (_) {}
}

async function main() {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  rotateCronLog();

  const product = productForSlot();
  const now = Date.now();
  const lastByPlatform = lastPostedByPlatform();

  // Keep only platforms past their own window; DRY plans the full list.
  let platforms = PLATFORMS;
  if (!DRY) {
    platforms = PLATFORMS.filter((p) => now - (lastByPlatform[p] || 0) >= gapFor(p));
    if (!platforms.length) {
      const detail = PLATFORMS
        .map((p) => `${p}=${Math.round((now - (lastByPlatform[p] || 0)) / 1000)}s/${Math.round(gapFor(p) / 1000)}s`)
        .join(' ');
      const row = { at: new Date().toISOString(), product, skipped: 'recent', platforms: PLATFORMS, gaps: detail };
      fs.appendFileSync(JSONL, JSON.stringify(row) + '\n');
      console.log(`${row.at} skipped product=${product} platform-gap ${detail}`);
      return 3;
    }
  }

  const body = { platforms, product, generate: true, lane: LANE, approved: !DRY };
  const started = Date.now();
  const res = await request('POST', '/api/meta-agent/campaign', body, TIMEOUT_MS);

  const row = {
    at: new Date().toISOString(),
    product,
    platforms,
    lane: LANE,
    dry: DRY,
    elapsedMs: Date.now() - started,
    httpStatus: res.httpStatus || null,
    ok: Boolean(res.ok),
    runId: res.runId || null,
    copy: res.copy || null,
    posted: Array.isArray(res.posted) ? res.posted : [],
    failed: Array.isArray(res.failed) ? res.failed : [],
    error: res.error || null,
    detail: res.detail || null,
  };
  try { fs.appendFileSync(JSONL, JSON.stringify(row) + '\n'); } catch (_) {}

  const ids = row.posted.map((p) => `${p.platform}:${p.id}`).join(',') || '-';
  const errs = row.failed.map((f) => `${f.platform}:${f.error || ''}${f.duplicate ? ' (duplicate)' : ''}`).join('; ') || row.error || row.detail || '-';
  const copy = row.copy ? `${row.copy.source}/${row.copy.lane || row.copy.provider || '?'}` : '?';
  console.log(`${row.at} ${row.ok ? 'posted' : 'no-post'} product=${product} copy=${copy} ids=${ids} err=${errs} ${row.elapsedMs}ms`);
  return row.ok ? 0 : 1;
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch (_) {}
    console.log(`${new Date().toISOString()} failed ${String((e && e.message) || e)}`);
    process.exit(1);
  });
