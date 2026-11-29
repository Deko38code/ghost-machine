#!/usr/bin/env node
// content-engine.mjs — turn a tracker snapshot into platform-ready social drafts.
// Dependency-free. Reads state.json + events.jsonl, emits a review queue (not auto-posted).
//
// Usage:
//   node content-engine.mjs                       # drafts from latest state.json -> queue/
//   node content-engine.mjs --state PATH --events PATH --queue DIR
//   node content-engine.mjs --stdout              # print drafts, do not write
//   node content-engine.mjs --symbol KIMCHI       # set the ticker shown in drafts
//
// Design rules (owner's, CLAUDE.md §10/§13/§50.1):
//   - Every number is read from the snapshot or fetched live. Nothing is invented.
//   - A missing figure is omitted, never guessed.
//   - Output is a DRAFT for the operator to review and post. This script never posts.

import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';

const HOME = process.env.HOME || '/home/ghost';
const DEF_ROOT = path.join(HOME, 'outputs', 'kimchi-tracker');

function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  if (i === -1) return def;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}
const FLAG = (n) => process.argv.includes('--' + n);

const STATE = arg('state', path.join(DEF_ROOT, 'state.json'));
const EVENTS = arg('events', path.join(DEF_ROOT, 'events.jsonl'));
const QUEUE = arg('queue', path.join(DEF_ROOT, 'queue'));

function readJson(p, def = null) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return def; } }
function readJsonl(p) {
  try {
    return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch { return []; }
}

// ---- live SOL price (DexScreener), cached 15 min, fallback to a passed value ----
const SOL_CACHE = path.join(DEF_ROOT, '.sol-price.json');
function fetchSolUsd() {
  const cached = readJson(SOL_CACHE);
  if (cached && cached.at && Date.now() - cached.at < 15 * 60 * 1000) return Promise.resolve(cached.usd);
  const url = 'https://api.dexscreener.com/latest/dex/search?q=SOL/USDC';
  return new Promise((resolve) => {
    const req = https.get(url, { headers: { 'user-agent': 'haksterai-tracker/1.0' }, timeout: 8000 }, (res) => {
      let b = '';
      res.on('data', (d) => (b += d));
      res.on('end', () => {
        try {
          const j = JSON.parse(b);
          const pair = (j.pairs || []).find((p) => p.priceUsd) || (j.pairs || [])[0];
          const usd = pair ? Number(pair.priceUsd) : null;
          if (usd) { try { fs.writeFileSync(SOL_CACHE, JSON.stringify({ at: Date.now(), usd })); } catch {} resolve(usd); }
          else resolve(cached ? cached.usd : null);
        } catch { resolve(cached ? cached.usd : null); }
      });
    });
    req.on('timeout', () => { req.destroy(); resolve(cached ? cached.usd : null); });
    req.on('error', () => resolve(cached ? cached.usd : null));
  });
}

// ---- derive facts; omit anything absent ----
function derive(state, solUsd) {
  const m = state.market || {};
  const mint = state.mint || {};
  const vault = state.vault || {};
  const dep = state.deployer || {};
  const f = { at: state.at || new Date().toISOString(), solUsd };

  if (Number.isFinite(m.priceUsd)) f.price = m.priceUsd;
  if (Number.isFinite(m.chg?.h24)) f.chg24 = m.chg.h24;
  if (Number.isFinite(m.mainLiqUsd)) { f.liq = m.mainLiqUsd; f.sellable = Math.round(m.mainLiqUsd / 2); }
  if (Number.isFinite(m.vol24Usd)) f.vol24 = m.vol24Usd;
  if (Number.isFinite(m.tx24)) f.tx24 = m.tx24;
  if (Number.isFinite(m.avgTradeUsd)) f.avg = m.avgTradeUsd;
  if (Number.isFinite(m.buys24) && Number.isFinite(m.sells24)) { f.buys = m.buys24; f.sells = m.sells24; }
  if (Number.isFinite(m.totalLiqUsd) && f.vol24) f.turnover = f.vol24 / m.totalLiqUsd;

  if (Number.isFinite(vault.sol)) f.vaultSol = vault.sol;
  if (Number.isFinite(vault.balance)) f.vaultTok = vault.balance;
  if (Number.isFinite(dep.sol)) f.depSol = dep.sol;

  if (Number.isFinite(mint.txPerHour)) f.txPerHour = mint.txPerHour;
  if (Number.isFinite(mint.gapMedianSec)) f.gapMed = mint.gapMedianSec;
  if (Number.isFinite(mint.sub5sShare)) f.sub5s = mint.sub5sShare;
  if (mint.verdict) f.verdict = mint.verdict;

  if (f.vaultSol != null && solUsd) f.vaultUsd = Math.round(f.vaultSol * solUsd);
  if (f.vaultUsd != null && f.sellable) f.vaultPctOfSellable = Math.round((f.vaultUsd / f.sellable) * 100);

  // Signals — only ones the data actually supports.
  const sig = [];
  if (f.gapMed != null && f.gapMed === 0 && f.sub5s != null && f.sub5s >= 0.5)
    sig.push(`median trade gap ${f.gapMed}s · ${Math.round(f.sub5s * 100)}% inside 5s — machine cadence`);
  if (f.sellable && f.liq) sig.push(`only ≈$${fmt(f.sellable)} of sellable liquidity on a $${fmt(f.liq)} book`);
  if (f.vaultUsd != null && f.sellable) sig.push(`vault holds ≈$${fmt(f.vaultUsd)} of real SOL while the book shows $${fmt(f.liq)}`);
  if (f.depSol != null && f.depSol < 1) sig.push(`deployer wallet down to ${f.depSol.toFixed(3)} SOL — the creator is out`);
  if (f.chg24 != null && f.chg24 <= -20) sig.push(`price ${f.chg24.toFixed(1)}% in 24h`);
  if (f.turnover != null && f.turnover < 0.06) sig.push(`turnover ${(f.turnover * 100).toFixed(1)}% — a dead book`);
  f.signals = sig;

  f.name = state.symbol || state.mintName || (typeof arg('symbol', null) === 'string' ? arg('symbol', null) : null) || 'TOKEN';
  return f;
}

function fmt(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return String(Math.round(n));
}
function usd(n) { return n == null ? '—' : '$' + fmt(n); }

// ---- templates ----
function xShort(f) {
  const head = f.chg24 != null ? `$${ticker(f)} is ${f.chg24.toFixed(1)}% in 24h.` : `$${ticker(f)} — signal read.`;
  const intro = 'The chart was the last thing to warn you. These fired earlier:';
  const cta = '\n\nWatching the chain, not the candles → [link]';
  let bullets = f.signals.slice(0, 3).map((s) => '• ' + s);
  const build = () => [head, '', intro, ...bullets].join('\n');
  while (build().length + cta.length > 280 && bullets.length > 1) bullets.pop();
  let out = build() + cta;
  if (out.length > 280) out = out.slice(0, 279) + '…';
  return out;
}

function ticker(f) { return (f.name || 'TOKEN').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 12); }

function xThread(f) {
  const t = [];
  t.push(`🧵 $${ticker(f)} — how it actually went down.\n\nNot the price. The structure. Every number below is on-chain and timestamped.`);
  if (f.chg24 != null || f.liq)
    t.push(`1/ The numbers\n\n• Price: $${f.price ?? '—'} (${f.chg24 != null ? f.chg24.toFixed(1) + '% 24h' : '—'})\n• Book: ${usd(f.liq)} (≈${usd(f.sellable)} sellable)\n• 24h volume: ${usd(f.vol24)} · turnover ${f.turnover != null ? (f.turnover * 100).toFixed(1) + '%' : '—'}`);
  f.signals.slice(0, 4).forEach((s, i) => t.push(`${i + 2}/ ${s}`));
  if (f.vaultSol != null)
    t.push(`The tell: the vault holds ${f.vaultSol.toFixed(0)} SOL${f.vaultUsd ? ` (≈${usd(f.vaultUsd)})` : ''} of real cash against a book that cannot absorb it. Paper gains, real exit.`);
  t.push(`We built a watcher that surfaces exactly these signals — cadence, vault moves, deployer balance, liquidity — on a 15s cycle, before the chart reacts.`);
  t.push(`Free tier: 1 token, Discord alerts. Paid: your watchlist at 15s. Link in bio. /end`);
  return t;
}

function telegram(f) {
  const lines = [`<b>$${ticker(f)} — signal read</b>`, ''];
  if (f.chg24 != null) lines.push(`📉 ${f.chg24.toFixed(1)}% / 24h`);
  if (f.liq) lines.push(`💧 Book ${usd(f.liq)} · sellable ≈${usd(f.sellable)}`);
  if (f.vaultUsd) lines.push(`🏦 Vault ${f.vaultSol.toFixed(0)} SOL ≈ ${usd(f.vaultUsd)}`);
  if (f.depSol != null) lines.push(`👤 Deployer ${f.depSol.toFixed(3)} SOL`);
  if (f.signals.length) { lines.push(''); f.signals.slice(0, 4).forEach((s) => lines.push('• ' + s)); }
  lines.push('', 'Watch the chain, not the candles. Free: 1 token → [link]');
  return lines.join('\n');
}

function tiktok(f) {
  const b = [];
  b.push(`HOOK (0-3s, face to camera): "${f.chg24 != null ? 'This token is down ' + Math.abs(f.chg24).toFixed(0) + ' percent' : 'This token is dying'} — and the chart was the LAST thing to warn you."`);
  b.push(`PROBLEM (3-10s, screen-record the chart): "Everyone stared at the candles. The real story was already on-chain, hours earlier."`);
  const sig = f.signals.slice(0, 3);
  sig.forEach((s, i) => b.push(`SIGNAL ${i + 1} (${10 + i * 10}-${20 + i * 10}s, cut to stat card): "${s}"`));
  b.push(`PAYOFF (${10 + sig.length * 10}-${20 + sig.length * 10}s): "That's not bad luck. That's structure. And structure leaves fingerprints."`);
  b.push(`CTA (last 5s, logo + url): "I built a watcher that reads these signals every 15 seconds. Free to try — link in bio."`);
  b.push('');
  b.push('B-ROLL: candlestick chart, vault dashboard, bot-cadence graph, deployer wallet balance going flat.');
  b.push('TEXT OVERLAY each signal with its timestamp. Receipts beat claims.');
  return b.join('\n');
}

function imageCard(f) {
  return [
    'IMAGE CARD — 1080×1080 PNG spec (designer or render service)',
    `Headline: $${ticker(f)}${f.chg24 != null ? '  ' + f.chg24.toFixed(1) + '% / 24h' : ''}`,
    'Four stat blocks:',
    `  1  Book            ${usd(f.liq)}   (sellable ≈${usd(f.sellable)})`,
    `  2  Vault           ${f.vaultSol != null ? f.vaultSol.toFixed(0) + ' SOL' : '—'}  ${f.vaultUsd ? '≈' + usd(f.vaultUsd) : ''}`,
    `  3  Deployer        ${f.depSol != null ? f.depSol.toFixed(3) + ' SOL' : '—'}`,
    `  4  Cadence         ${f.gapMed != null ? f.gapMed + 's median gap' : '—'}`,
    'Footer: haksterai.com  ·  watch the chain, not the candles',
    'Colours: dark bg, green #00ff41 accents, monospace stat labels.',
  ].join('\n');
}

function bundle(f) {
  return [
    `# Drafts — ${ticker(f)} — ${new Date().toISOString()}`,
    `# Source: ${STATE} · SOL $${f.solUsd ?? 'n/a'}`,
    '',
    '===== X / TWITTER · SHORT =====',
    xShort(f),
    '',
    '===== X / TWITTER · THREAD =====',
    xThread(f).map((t, i) => `--- tweet ${i + 1} ---\n${t}`).join('\n\n'),
    '',
    '===== TELEGRAM =====',
    telegram(f),
    '',
    '===== TIKTOK / SHORTS SCRIPT =====',
    tiktok(f),
    '',
    '===== IMAGE CARD =====',
    imageCard(f),
    '',
  ].join('\n');
}

// ---- main ----
(async () => {
  const state = readJson(STATE);
  if (!state) { console.error('no state at', STATE); process.exit(2); }
  const solUsd = await fetchSolUsd();
  const f = derive(state, solUsd);
  const out = bundle(f);

  if (FLAG('stdout')) { process.stdout.write(out); return; }

  fs.mkdirSync(QUEUE, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(QUEUE, `${stamp}-${ticker(f).toLowerCase()}.md`);
  fs.writeFileSync(file, out);
  // One-line summary the tracker can append to its own run log.
  console.log(`draft queued: ${file}`);
  console.log(`signals: ${f.signals.length} · price ${f.chg24 != null ? f.chg24.toFixed(1) + '%' : '—'} · book ${usd(f.liq)}`);
})();
