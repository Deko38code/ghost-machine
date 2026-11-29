#!/usr/bin/env node
// kimchi-track.mjs — passive tracker for KIMCHI (pump.fun token) + the operator's infra.
// Read-only: public Solana RPC, DexScreener, DNS and TLS. No auth attempts, no scraping behind logins.
//
// Usage:
//   node kimchi-track.mjs            one cycle, human summary
//   node kimchi-track.mjs --json     one cycle, JSON only
//   node kimchi-track.mjs --quiet    one cycle, only alerts (exit 1 if any CRITICAL)
//
// Files written next to this script:
//   state.json      last-seen baseline (balances, sigs, DNS, ASN cache)
//   snapshots.jsonl one line per cycle (price, liquidity, volume, cadence)
//   events.jsonl    append-only notable changes (alerts + diffs)
//
// Cron (owner installs; nothing here schedules itself):
//   */15 * * * * cd /home/ghost/outputs/kimchi-tracker && node kimchi-track.mjs --quiet >> cron.log 2>&1

import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import tls from 'node:tls';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const STATE = path.join(DIR, 'state.json');
const SNAP = path.join(DIR, 'snapshots.jsonl');
const EVENTS = path.join(DIR, 'events.jsonl');

const MINT = 'CSocnzcRpgSCr1naKcNTieWZUxb6rABe45j844m7pump';
const VAULT = 'Gs5FHwYLrDBmCmiv5VhBLCvyiBmBYfcPedZDqR88GYeX';
const VAULT_TA = 'BNqJdBaJLVj9fjuNYGJKM4jbHqPntATBaHyY6HgKhf5P';
const DEPLOYER = 'EFSr396A6Jh7bNCSujGRLMkyXspbWitEvjNVatGD56oF';

const RPC = [
  'https://api.mainnet-beta.solana.com',
  'https://solana-rpc.publicnode.com',
  'https://solana.drpc.org',
];

const HOSTS = [
  'j7tracker.io', 'docs.j7tracker.io', 'core.j7tracker.io', 'automations.j7tracker.io',
  'tx-nyc.j7tracker.io', 'tx-lax.j7tracker.io', 'tx-fra.j7tracker.io', 'tx-sgp.j7tracker.io',
  'proxy.j7bot.io', 'j7bot.io', 'kimchitoken.com', 'kimchitrader.com', 'metadata.j7tracker.io',
];

const args = new Set(process.argv.slice(2));
const JSON_ONLY = args.has('--json');
const QUIET = args.has('--quiet');

const now = () => new Date().toISOString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return null; }
}

async function jfetch(url, opts = {}, tries = 2) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(opts.timeout || 15000) });
      if (!r.ok) throw new Error('http ' + r.status);
      return await r.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(600);
    }
  }
}

let rpcIdx = 0;
async function rpc(method, params) {
  let lastErr;
  for (let a = 0; a < RPC.length; a++) {
    const url = RPC[(rpcIdx + a) % RPC.length];
    try {
      const out = await jfetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      }, 2);
      if (out.error) throw new Error(out.error.message || 'rpc error');
      rpcIdx = (rpcIdx + a) % RPC.length;
      return out.result;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

async function solBalance(addr) {
  try {
    const r = await rpc('getBalance', [addr]);
    return r.value / 1e9;
  } catch { return null; }
}

async function tokenBalance(owner, mint) {
  try {
    const r = await rpc('getTokenAccountsByOwner', [owner, { mint }, { encoding: 'jsonParsed' }]);
    let total = 0;
    for (const a of r.value) {
      const info = a.account.data.parsed.info;
      total += Number(info.tokenAmount.uiAmountString || 0);
    }
    return total;
  } catch { return null; }
}

async function mintStats() {
  const sigs = await rpc('getSignaturesForAddress', [MINT, { limit: 400 }]);
  const ts = sigs.map((s) => s.blockTime).filter(Boolean).sort((a, b) => a - b);
  if (ts.length < 2) return null;
  const gaps = [];
  for (let i = 1; i < ts.length; i++) gaps.push(ts[i] - ts[i - 1]);
  const sorted = [...gaps].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const spanH = (ts[ts.length - 1] - ts[0]) / 3600;
  const txPerHour = spanH > 0 ? ts.length / spanH : 0;
  const sub5 = gaps.filter((g) => g <= 5).length / gaps.length;

  // Who is trading: sample payers + programs from the newest few transactions.
  const payers = new Map();
  const programs = new Map();
  let sampled = 0;
  for (const s of sigs.slice(0, 8)) {
    try {
      const tx = await rpc('getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1 }]);
      if (!tx) { await sleep(250); continue; }
      const keys = tx.transaction.message.accountKeys;
      const payer = keys[0]?.pubkey || keys[0];
      if (payer) payers.set(payer, (payers.get(payer) || 0) + 1);
      for (const ix of tx.transaction.message.instructions) {
        const pid = ix.programId || '';
        if (pid) programs.set(pid, (programs.get(pid) || 0) + 1);
      }
      sampled++;
      await sleep(250);
    } catch { await sleep(400); }
  }
  const topPayers = [...payers.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topPrograms = [...programs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  // Automation verdict: high rate + tight median gap + repeated payers = bots.
  let verdict = 'unknown';
  if (txPerHour > 30 && median <= 30) verdict = 'automated';
  else if (txPerHour > 30) verdict = 'mixed';
  else verdict = 'human-paced';

  return {
    sigs: ts.length, windowHours: +spanH.toFixed(2), txPerHour: +txPerHour.toFixed(1),
    gapMedianSec: median, sub5sShare: +sub5.toFixed(2),
    sampled, uniquePayers: payers.size,
    topPayers: topPayers.map(([a, n]) => ({ payer: a, tx: n })),
    topPrograms: topPrograms.map(([p, n]) => ({ program: p, calls: n })),
    verdict,
  };
}

async function markets() {
  const d = await jfetch(`https://api.dexscreener.com/latest/dex/tokens/${MINT}`, {}, 2);
  const pairs = (d.pairs || [])
    .filter((p) => p.chainId === 'solana')
    .sort((a, b) => ((b.liquidity && b.liquidity.usd) || 0) - ((a.liquidity && a.liquidity.usd) || 0));
  const main = pairs[0];
  const liq = pairs.reduce((s, p) => s + ((p.liquidity && p.liquidity.usd) || 0), 0);
  const vol24 = pairs.reduce((s, p) => s + ((p.volume && p.volume.h24) || 0), 0);
  const tx24 = pairs.reduce((s, p) => {
    const t = (p.txns && p.txns.h24) || {};
    return s + (t.buys || 0) + (t.sells || 0);
  }, 0);
  const buys = pairs.reduce((s, p) => s + (((p.txns || {}).h24 || {}).buys || 0), 0);
  const sells = pairs.reduce((s, p) => s + (((p.txns || {}).h24 || {}).sells || 0), 0);
  return {
    pairs: pairs.length,
    mainDex: main?.dexId, mainPair: main?.pairAddress, priceUsd: main ? Number(main.priceUsd) : null,
    mainLiqUsd: main?.liquidity?.usd ?? null, totalLiqUsd: Math.round(liq), vol24Usd: Math.round(vol24),
    tx24, buys24: buys, sells24: sells,
    avgTradeUsd: tx24 ? +(vol24 / tx24).toFixed(2) : null,
    chg: { m5: main?.priceChange?.m5 ?? null, h1: main?.priceChange?.h1 ?? null, h24: main?.priceChange?.h24 ?? null },
  };
}

const asnCache = (state) => (state && state.asn) || {};

async function infra(state) {
  const cache = asnCache(state);
  const out = {};
  for (const h of HOSTS) {
    let ips = [];
    try { ips = await dns.resolve4(h); } catch { /* NXDOMAIN or no A */ }
    const rec = { ips: ips.sort() };
    if (ips.length) {
      const ip = ips[0];
      if (!cache[ip]) {
        try {
          const info = await jfetch(`https://ipinfo.io/${ip}/json`, {}, 1);
          cache[ip] = { org: info.org || null, city: info.city || null, country: info.country || null, timezone: info.timezone || null };
        } catch { cache[ip] = { org: null }; }
        await sleep(200);
      }
      rec.asn = cache[ip] || null;
    }
    out[h] = rec;
  }
  return { hosts: out, asn: cache };
}

async function tlsCert(host, days) {
  return new Promise((resolve) => {
    const s = tls.connect({ host, port: 443, servername: host, timeout: 8000 }, () => {
      const c = s.getPeerCertificate();
      s.end();
      if (!c || !c.valid_to) return resolve(null);
      const end = new Date(c.valid_to).getTime();
      resolve({ notAfter: c.valid_to, daysLeft: Math.floor((end - Date.now()) / 86400000) });
    });
    s.on('error', () => resolve(null));
    s.on('timeout', () => { s.destroy(); resolve(null); });
  });
}

// ---- diff & alerts -------------------------------------------------------
function diff(prev, cur) {
  const events = [];
  const push = (sev, kind, msg, data) => events.push({ at: now(), sev, kind, msg, data });

  if (!prev) { push('info', 'baseline', 'first run, baseline recorded', null); return events; }

  // 1. The 750M vault is the whole thesis — any change is the headline.
  ifPrev(prev.vault, cur.vault, 'vault kimchi', (a, b) => {
    push('critical', 'vault-move', `VAULT KIMCHI ${a.balance} -> ${b.balance}`, { from: a.balance, to: b.balance, ta: VAULT_TA });
  });
  ifPrev(prev.deployer, cur.deployer, 'deployer sol', (a, b) => {
    push('warn', 'deployer-activity', `deployer SOL ${a.sol} -> ${b.sol}`, { from: a.sol, to: b.sol });
  });

  // 2. Bot/trading regime shift.
  const pm = prev.mint, cm = cur.mint;
  if (pm && cm) {
    if (pm.verdict !== cm.verdict) push('warn', 'regime', `trade regime ${pm.verdict} -> ${cm.verdict} (${cm.txPerHour}/h, median gap ${cm.gapMedianSec}s)`);
    const r = cm.txPerHour / (pm.txPerHour || 1);
    if (r >= 3) push('warn', 'volume-spike', `mint traffic ${pm.txPerHour}/h -> ${cm.txPerHour}/h (x${r.toFixed(1)})`);
  }
  if (prev.market && cur.market && prev.market.priceUsd && cur.market.priceUsd) {
    const chg = (cur.market.priceUsd / prev.market.priceUsd - 1) * 100;
    if (Math.abs(chg) >= 10) push('warn', 'price', `price ${prev.market.priceUsd} -> ${cur.market.priceUsd} (${chg.toFixed(1)}%)`);
  }

  // 3. Infra: DNS/ASN drift is the only IP signal that exists if his proxy changes.
  if (prev.infra && cur.infra) {
    for (const [h, rec] of Object.entries(cur.infra.hosts)) {
      const old = prev.infra.hosts[h];
      if (!old) continue;
      const o = (old.ips || []).join(','), n = (rec.ips || []).join(',');
      if (o !== n) push(rec.ips.length ? 'warn' : 'info', 'dns', `${h} A ${o || '-'} -> ${n || 'NXDOMAIN'}`, { host: h, before: old.ips, after: rec.ips, asn: rec.asn });
    }
  }
  return events;
}

function ifPrev(a, b, label, fn) {
  if (!a || !b) return;
  if (JSON.stringify(a) !== JSON.stringify(b)) fn(a, b);
}

// ---- main ---------------------------------------------------------------
const state = loadState();

const [vaultBal, vaultSol, depSol, mint, market, net] = await Promise.all([
  tokenBalance(VAULT, MINT).catch(() => null),
  solBalance(VAULT),
  solBalance(DEPLOYER),
  mintStats().catch(() => null),
  markets().catch(() => null),
  infra(state).catch(() => null),
]);

const tlsKimchi = await tlsCert('www.kimchitoken.com');
if (tlsKimchi) tlsKimchi.host = 'www.kimchitoken.com';
const tlsTrader = await tlsCert('www.kimchitrader.com');
if (tlsTrader) tlsTrader.host = 'www.kimchitrader.com';

const cur = {
  at: now(),
  vault: { balance: vaultBal, sol: vaultSol },
  deployer: { sol: depSol },
  mint,
  market,
  infra: net ? { hosts: net.hosts } : null,
  asn: net ? net.asn : (state?.asn || {}),
  tls: { kimchitoken: tlsKimchi, kimchitrader: tlsTrader },
};

const events = diff(state, cur);

fs.writeFileSync(SNAP, JSON.stringify(cur) + '\n', { flag: 'a' });
for (const e of events) fs.writeFileSync(EVENTS, JSON.stringify(e) + '\n', { flag: 'a' });
fs.writeFileSync(STATE, JSON.stringify(cur, null, 2) + '\n');

if (JSON_ONLY) {
  console.log(JSON.stringify({ ...cur, events }, null, 2));
  process.exit(events.some((e) => e.sev === 'critical') ? 1 : 0);
}

if (QUIET) {
  if (!events.length) process.exit(0);
  for (const e of events) console.log(`[${e.sev.toUpperCase()}] ${e.msg}`);
  process.exit(events.some((e) => e.sev === 'critical') ? 1 : 0);
}

const m = cur.market, k = cur.mint;
const pad = (s, n) => String(s ?? '-').padEnd(n);
console.log(`KIMCHI tracker · ${cur.at}`);
console.log('─'.repeat(64));
if (m) {
  console.log(`market    price $${m.priceUsd}  liq $${m.totalLiqUsd.toLocaleString()}  vol24 $${m.vol24Usd.toLocaleString()}`);
  console.log(`          ${m.pairs} pairs · 24h ${m.tx24} tx (${m.buys24} buy / ${m.sells24} sell) · avg $${m.avgTradeUsd}`);
  console.log(`          change 5m ${m.chg.m5}% · 1h ${m.chg.h1}% · 24h ${m.chg.h24}%`);
}
if (k) {
  console.log(`bots      ${k.txPerHour} tx/h · median gap ${k.gapMedianSec}s · ${(k.sub5sShare * 100).toFixed(0)}% gaps <=5s · verdict ${k.verdict}`);
  if (k.sampled) console.log(`          ${k.sampled} sampled · ${k.uniquePayers} unique payers · top ${k.topPayers[0] ? k.topPayers[0].payer.slice(0, 8) + '… ' + k.topPayers[0].tx + ' tx' : '-'}`);
}
console.log(`vault     ${cur.vault.balance ?? '?'} KIMCHI · ${cur.vault.sol ?? '?'} SOL`);
console.log(`deployer  ${cur.deployer.sol ?? '?'} SOL`);
if (cur.infra) {
  const rows = Object.entries(cur.infra.hosts).filter(([, r]) => r.ips.length);
  const orgs = [...new Set(rows.map(([, r]) => r.asn?.org || '?'))];
  console.log(`infra     ${rows.length} hosts up · ${orgs.join(' / ')}`);
  const nx = Object.entries(cur.infra.hosts).filter(([, r]) => !r.ips.length && r.ips !== undefined).map(([h]) => h);
  if (nx.length) console.log(`          no A record: ${nx.join(', ')}`);
}
if (tlsKimchi) console.log(`tls       www.kimchitoken.com ${tlsKimchi.daysLeft} d left${tlsKimchi.daysLeft < 0 ? ' (EXPIRED)' : ''}`);
if (events.length) {
  console.log('─'.repeat(64));
  for (const e of events) console.log(`[${e.sev.toUpperCase()}] ${e.msg}`);
} else {
  console.log('─'.repeat(64));
  console.log('no change since last run');
}
process.exit(events.some((e) => e.sev === 'critical') ? 1 : 0);
