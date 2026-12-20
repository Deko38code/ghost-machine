#!/usr/bin/env node
'use strict';
/*
 * codex-responder — one cluster node for the Codex lanes.
 *
 * Runs on every box in the cluster (dell / parrot / box3). Dell is the auth
 * AUTHORITY: it owns ~/.codex/auth.json and is the only node that refreshes the
 * OAuth token. Followers fetch the current access token from the broker over
 * the LAN and never write auth.json, because two independent refreshes of the
 * same ChatGPT account invalidate each other's refresh-token lineage.
 *
 * Endpoints (all but /health require x-cluster-secret):
 *   GET  /health    -> {ok, box, role, caps, auth, exp}
 *   POST /token     -> {access_token, account_id, exp}   (broker only)
 *   POST /respond   -> streams the ChatGPT Responses SSE back verbatim
 *   POST /cli       -> {content, usage, ms}   (codex exec on this box)
 */

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const PORT = Number(process.env.RESPONDER_PORT || 8610);
const BIND = process.env.RESPONDER_BIND || '0.0.0.0';
const BOX_ID = process.env.BOX_ID || os.hostname();
const ROLE = process.env.AUTH_BROKER === '1' ? 'broker' : 'follower';
const BROKER_URL = (process.env.AUTH_BROKER_URL || '').replace(/\/+$/, '');
const HOME = process.env.RESPONDER_HOME || os.homedir();
const CODEX_HOME = process.env.CODEX_HOME || path.join(HOME, '.codex');
const CODEX_RESPONSES_URL = process.env.CODEX_RESPONSES_URL || 'https://chatgpt.com/backend-api/codex/responses';
const CODEX_OAUTH_TOKEN_URL = process.env.CODEX_OAUTH_TOKEN_URL || 'https://auth.openai.com/oauth/token';
const CODEX_OAUTH_CLIENT_ID = process.env.CODEX_OAUTH_CLIENT_ID || 'app_EMoamEEZ73f0CkXaXp7hrann';
// `codex` is installed per-user (nvm bin or ~/.local/bin) and pm2 starts this
// service with a minimal PATH, so the binary is resolved explicitly instead of
// trusting `spawn('codex')` to find it.
function resolveCodexBin() {
  if (process.env.CODEX_BIN) return process.env.CODEX_BIN;
  const cands = [path.join(HOME, '.local', 'bin', 'codex')];
  try {
    const nvm = path.join(HOME, '.nvm', 'versions', 'node');
    for (const v of fs.readdirSync(nvm).sort().reverse()) cands.push(path.join(nvm, v, 'bin', 'codex'));
  } catch { /* no nvm */ }
  for (const c of cands) {
    try { if (fs.statSync(c).isFile()) return c; } catch { /* next */ }
  }
  return 'codex';
}
const CMD_CODE = resolveCodexBin();

function readSecret() {
  if (process.env.RESPONDER_SECRET) return process.env.RESPONDER_SECRET.trim();
  for (const p of [path.join(HOME, 'codex-cluster', 'secret'), '/home/ghost/codex-cluster/secret']) {
    try { const s = fs.readFileSync(p, 'utf8').trim(); if (s) return s; } catch { /* next */ }
  }
  return '';
}
const SECRET = readSecret();

const authFile = () => path.join(CODEX_HOME, 'auth.json');

function readAuth() {
  try {
    const j = JSON.parse(fs.readFileSync(authFile(), 'utf8'));
    if (!j || !j.tokens || !j.tokens.access_token) return null;
    return j;
  } catch { return null; }
}

// exp (seconds) from the access-token JWT, or 0 when it cannot be read.
function tokenExp(token) {
  try {
    const part = String(token).split('.')[1];
    if (!part) return 0;
    const j = JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    return Number(j.exp) || 0;
  } catch { return 0; }
}

let _brokerCache = { token: null, accountId: '', exp: 0, at: 0 };
let _localRefreshing = null;

async function refreshLocal(auth) {
  if (_localRefreshing) return _localRefreshing;
  _localRefreshing = (async () => {
    const rt = auth && auth.tokens && auth.tokens.refresh_token;
    if (!rt) return null;
    const res = await fetch(CODEX_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: CODEX_OAUTH_CLIENT_ID,
        grant_type: 'refresh_token',
        refresh_token: rt,
        scope: 'openid profile email',
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) { log(`token refresh answered ${res.status}`); return null; }
    const j = await res.json();
    if (!j || !j.access_token) return null;
    const next = {
      ...auth,
      tokens: {
        ...auth.tokens,
        access_token: j.access_token,
        ...(j.refresh_token ? { refresh_token: j.refresh_token } : {}),
        ...(j.id_token ? { id_token: j.id_token } : {}),
      },
      last_refresh: new Date().toISOString(),
    };
    try { fs.writeFileSync(authFile(), JSON.stringify(next, null, 2), { mode: 0o600 }); }
    catch (e) { log(`could not persist refreshed token: ${e.message}`); }
    return next;
  })().finally(() => { _localRefreshing = null; });
  return _localRefreshing;
}

async function fetchBrokerToken() {
  if (!BROKER_URL) throw new Error('AUTH_BROKER_URL is not set on a follower node');
  const res = await fetch(`${BROKER_URL}/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-cluster-secret': SECRET },
    body: '{}',
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`broker answered ${res.status}`);
  const j = await res.json();
  if (!j || !j.access_token) throw new Error('broker returned no token');
  return j;
}

// Returns {access_token, account_id}. Broker refreshes when <5 min remain.
async function getToken() {
  if (ROLE === 'broker') {
    let auth = readAuth();
    if (!auth) throw new Error('auth.json is missing on the broker — run `codex login` here');
    const exp = tokenExp(auth.tokens.access_token);
    if (!exp || exp * 1000 - Date.now() < 5 * 60 * 1000) {
      const refreshed = await refreshLocal(auth);
      if (refreshed) auth = refreshed;
    }
    return { access_token: auth.tokens.access_token, account_id: auth.tokens.account_id || '', exp: tokenExp(auth.tokens.access_token) };
  }
  // follower: cached until 2 min before expiry
  if (_brokerCache.token && _brokerCache.exp * 1000 - Date.now() > 120000) {
    return { access_token: _brokerCache.token, account_id: _brokerCache.accountId, exp: _brokerCache.exp };
  }
  const j = await fetchBrokerToken();
  _brokerCache = { token: j.access_token, accountId: j.account_id || '', exp: Number(j.exp) || tokenExp(j.access_token), at: Date.now() };
  return { access_token: _brokerCache.token, account_id: _brokerCache.accountId, exp: _brokerCache.exp };
}

// Only the home LAN and loopback may talk to this service at all.
function lanAllowed(ip) {
  const a = String(ip || '').replace(/^::ffff:/, '');
  if (a === '127.0.0.1' || a === '::1') return true;
  if (a === '10.0.0.210' || a === '10.0.0.131' || a === '10.0.0.251') return true;
  if (/^10\./.test(a) || /^192\.168\./.test(a) || /^172\.(1[6-9]|2\d|3[01])\./.test(a)) return true;
  return false;
}

function log(...a) { console.log(`[responder:${BOX_ID}]`, ...a); }

function json(res, code, obj) {
  // A hedged request may abort this node before the child exits; the handler then
  // fires on a closed response. Without this guard writeHead throws
  // ERR_HTTP_HEADERS_SENT as an uncaught exception and kills the responder.
  if (res.headersSent || res.writableEnded || res.destroyed) { try { res.end(); } catch {} return; }
  const s = JSON.stringify(obj);
  try {
    res.writeHead(code, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(s) });
    res.end(s);
  } catch (_) { try { res.end(); } catch {} }
}

function readBody(req, limit = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { req.destroy(); return reject(new Error('body too large')); }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleRespond(req, res, payload) {
  const body = payload && payload.body;
  if (!body || typeof body !== 'object') return json(res, 400, { error: 'body.body object required' });
  const started = Date.now();
  let tok;
  try { tok = await getToken(); }
  catch (e) { return json(res, 503, { error: `no token: ${e.message}`, box: BOX_ID }); }

  const upstream = await fetch(CODEX_RESPONSES_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${tok.access_token}`,
      'chatgpt-account-id': tok.account_id || '',
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'OpenAI-Beta': 'responses=experimental',
      'originator': 'codex_cli_rs',
      'User-Agent': 'codex_cli_rs/0.60.0',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180000),
  });

  if (!upstream.ok) {
    let detail = '';
    try { detail = (await upstream.text()).slice(0, 400); } catch { /* consumed */ }
    return json(res, upstream.status, { error: `upstream ${upstream.status}: ${detail}`, box: BOX_ID });
  }

  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache, no-transform',
    'x-responder-box': BOX_ID,
    'x-responder-ttfb-ms': String(Date.now() - started),
  });
  const reader = upstream.body.getReader();
  let closed = false;
  res.on('close', () => {
    closed = true;
    try { reader.cancel(); } catch { /* already gone */ }
  });
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done || closed) break;
      res.write(Buffer.from(value));
    }
  } catch (e) {
    if (!closed) log(`stream error: ${e.message}`);
  } finally {
    if (!closed) log(`respond ok ${Date.now() - started}ms`);
    try { res.end(); } catch { /* already closed */ }
  }
}

// -- concurrency gate ---------------------------------------------------------
// Each in-flight codex costs roughly 1 GB. Unbounded spawns on a 7.8 GB box are
// what turned a burst into swap thrash, so cap them and queue the rest.
const MAX_CLI = Math.max(1, Number(process.env.CLI_MAX_CONCURRENT || 2));
const CLI_QUEUE_MS = Math.max(5000, Number(process.env.CLI_QUEUE_MS || 120000));
let cliActive = 0;
const cliQueue = [];

function acquireCli(start) {
  if (cliActive < MAX_CLI) { cliActive += 1; start(); }
  else cliQueue.push(start);
}

function releaseCli() {
  const next = cliQueue.shift();
  if (next) next();            // hand the slot over, count unchanged
  else cliActive = Math.max(0, cliActive - 1);
}

function handleCli(req, res, payload) {
  if (!String((payload && payload.prompt) || '').trim()) return json(res, 400, { error: 'prompt required' });
  const askedAt = Date.now();
  const job = () => {
    clearTimeout(expiry);
    if (res.writableEnded || res.destroyed) return releaseCli();
    if (Date.now() - askedAt > 50) log(`cli queued ${Date.now() - askedAt}ms`);
    spawnCli(req, res, payload);
  };
  const expiry = setTimeout(() => {
    const i = cliQueue.indexOf(job);
    if (i !== -1) { cliQueue.splice(i, 1); if (!res.headersSent) json(res, 503, { error: 'cluster busy', box: BOX_ID }); }
  }, CLI_QUEUE_MS);
  acquireCli(job);
}

// True when this box's config.toml actually declares the given table path.
// `-c mcp_servers.x.enabled=false` CREATES that table when it is absent, and codex
// then refuses the whole config with "invalid transport in mcp_servers.x" — which
// is exactly what took the parrot lane down on 2026-12-20 (its config.toml has no
// mcp_servers block at all). So an override is only passed where the server exists.
function codexConfigDefines(tablePath) {
  try {
    const txt = fs.readFileSync(path.join(CODEX_HOME, 'config.toml'), 'utf8');
    const lit = tablePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('^\\s*\\[' + lit + '\\]', 'm').test(txt);
  } catch { return false; }
}

function spawnCli(req, res, payload) {
  const prompt = String(payload && payload.prompt || '');
  const model = String(payload && payload.model || '');
  if (!prompt.trim()) return json(res, 400, { error: 'prompt required' });
  // Chat/code lane: never boot the browser MCP servers here. With them on, every
  // request spawned playwright-mcp -> npm exec -> Chromium (~1 GB extra plus a CPU
  // burst), which is what drove this box into swap thrash under load.
  //
  // Connector plugins (Notion, Stripe, …) try to OAuth on every turn and fail with
  // rmcp AuthRequired, which the responder reports as "exit 1" and the lane counts
  // as a failure. We run Codex Pro with no login, so nothing here needs them.
  // Measured 2026-12-20 on a PONG turn: authErrors 1 -> 0, 6.06 s -> 5.34 s.
  const flags = ['-c', 'features.plugins=false'];
  for (const srv of ['playwright', 'screenshot']) {
    if (codexConfigDefines('mcp_servers.' + srv)) flags.push('-c', `mcp_servers.${srv}.enabled=false`);
  }
  attemptCli(req, res, { prompt, model, flags, canRetry: true, started: Date.now() });
}

// One `codex exec` attempt. If a flag this box's codex build does not accept makes
// it refuse the config, the turn is retried once with no `-c` overrides at all — a
// hardening flag must never cost the lane a working turn. The concurrency slot is
// held across the retry and released exactly once.
function attemptCli(req, res, { prompt, model, flags, canRetry, started }) {
  const args = ['exec', '--skip-git-repo-check', '-C', os.tmpdir(), '-s', 'read-only', '--json', ...flags];
  if (model && !model.includes(':')) args.push('-m', model);
  args.push('-');
  const child = spawn(CMD_CODE, args, { env: { ...process.env, HOME, CODEX_HOME, PATH: path.dirname(CMD_CODE) + ':' + (process.env.PATH || '') } });
  let stdout = '', stderr = '', settled = false;
  const timer = setTimeout(() => { try { child.kill('SIGTERM'); } catch { /* gone */ } }, 180000);
  const finish = (fn) => { if (settled) return; settled = true; clearTimeout(timer); fn(); };
  child.stdin.on('error', () => {});
  child.stdin.write(prompt);
  child.stdin.end();
  child.stdout.on('data', (d) => { stdout += d.toString(); });
  child.stderr.on('data', (d) => { stderr += d.toString(); });
  child.on('error', (e) => finish(() => { releaseCli(); json(res, 500, { error: `spawn failed: ${e.message}`, box: BOX_ID }); }));
  child.on('close', (code) => finish(() => {
    let content = '', usage = null;
    for (const line of stdout.split('\n')) {
      const t = line.trim();
      if (!t.startsWith('{')) continue;
      let evt; try { evt = JSON.parse(t); } catch { continue; }
      if (evt.type === 'item.completed' && evt.item && evt.item.type === 'agent_message' && typeof evt.item.text === 'string') content = evt.item.text;
      else if (evt.type === 'turn.completed' && evt.usage) usage = evt.usage;
    }
    if (!content.trim()) {
      const errText = stderr || `exit ${code}`;
      if (canRetry && code !== 0 && /Error loading config\.toml|invalid transport/i.test(errText)) {
        log(`cli retry without -c overrides: ${errText.replace(/\s+/g, ' ').slice(0, 140)}`);
        return attemptCli(req, res, { prompt, model, flags: [], canRetry: false, started });
      }
      releaseCli();
      return json(res, code === 0 ? 502 : 500, { error: errText.slice(0, 500), box: BOX_ID });
    }
    releaseCli();
    log(`cli ok ${Date.now() - started}ms`);
    json(res, 200, { content: content.trim(), usage, ms: Date.now() - started, box: BOX_ID });
  }));
}

const server = http.createServer(async (req, res) => {
  const ip = req.socket.remoteAddress;
  if (!lanAllowed(ip)) return json(res, 403, { error: 'lan only' });

  const url = (req.url || '').split('?')[0];
  if (req.method === 'GET' && url === '/health') {
    let authOk = false, exp = 0;
    try {
      const t = await getToken();
      authOk = Boolean(t.access_token);
      exp = t.exp || 0;
    } catch { /* reported below */ }
    return json(res, 200, {
      ok: authOk,
      box: BOX_ID,
      role: ROLE,
      caps: ROLE === 'broker' ? ['responses', 'cli'] : (process.env.CLI_CAPABLE === '1' ? ['responses', 'cli'] : ['responses']),
      auth: authOk,
      exp,
      codexBin: ROLE === 'broker' || process.env.CLI_CAPABLE === '1' ? CMD_CODE : null,
      ts: Date.now(),
    });
  }

  const secretOk = SECRET && String(req.headers['x-cluster-secret'] || '') === SECRET;
  if (!secretOk) return json(res, 401, { error: 'bad cluster secret' });

  try {
    if (req.method === 'POST' && url === '/token') {
      if (ROLE !== 'broker') return json(res, 404, { error: 'not the broker' });
      const t = await getToken();
      return json(res, 200, { access_token: t.access_token, account_id: t.account_id, exp: t.exp, box: BOX_ID });
    }
    if (req.method === 'POST' && url === '/respond') {
      const payload = JSON.parse(await readBody(req) || '{}');
      return await handleRespond(req, res, payload);
    }
    if (req.method === 'POST' && url === '/cli') {
      const payload = JSON.parse(await readBody(req) || '{}');
      return handleCli(req, res, payload);
    }
    return json(res, 404, { error: 'not found' });
  } catch (e) {
    log(`request error: ${e.message}`);
    return json(res, 500, { error: String(e.message || e).slice(0, 300), box: BOX_ID });
  }
});

server.listen(PORT, BIND, () => log(`listening on ${BIND}:${PORT} role=${ROLE} broker=${BROKER_URL || '-'} secret=${SECRET ? 'set' : 'MISSING'}`));
