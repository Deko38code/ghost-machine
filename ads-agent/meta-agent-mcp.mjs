#!/usr/bin/env node
/* meta-agent-mcp — stdio MCP server exposing the haksterAi meta/ads agent.
 *
 * The ads agent itself runs on our own server (server/src/metaAgent.js); this
 * bridge gives Muse Code the same tools the CLI agent has, on the same locked
 * model config. Nothing here creates a second ad path: every tool is a thin
 * call to the owner-gated /api/meta-agent routes, so the spend gate
 * (PAUSED-by-default, activate() needs confirm:true) is enforced server-side.
 *
 * Auth: reads ~/.hakster/config.json (server + apiKey) at runtime, or
 * HAKSTER_URL / HAKSTER_API_KEY from the environment. No key is printed,
 * logged or put in argv (§9, §23, §31).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';

const HOME = os.homedir();

function loadConfig() {
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(path.join(HOME, '.hakster', 'config.json'), 'utf8')); } catch (_) {}
  const base = String(process.env.HAKSTER_URL || cfg.server || 'http://127.0.0.1:3579').replace(/\/+$/, '');
  const key = process.env.HAKSTER_API_KEY || cfg.apiKey || '';
  return { base, key };
}

function request(method, route, body) {
  const { base, key } = loadConfig();
  return new Promise((resolve) => {
    if (!key) return resolve({ ok: false, error: 'no_hakster_key', detail: '~/.hakster/config.json has no apiKey and HAKSTER_API_KEY is unset' });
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
        resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, response: parsed ?? String(data).slice(0, 4000) });
      });
    });
    req.on('error', (e) => resolve({ ok: false, error: 'unreachable', detail: e.message }));
    req.setTimeout(30000, () => { req.destroy(); resolve({ ok: false, error: 'timeout', detail: 'no answer within 30s' }); });
    if (payload) req.write(payload);
    req.end();
  });
}

const TOOLS = [
  { name: 'meta_agent_status', description: 'Which ad platforms are configured and which env vars each one still needs. Read-only.', inputSchema: { type: 'object', properties: {} } },
  { name: 'meta_agent_health', description: 'Compact ads-agent health: configured platforms, total platforms, run counts. Read-only.', inputSchema: { type: 'object', properties: {} } },
  { name: 'meta_agent_verify', description: 'Live credential check per platform (does the token actually work). Read-only.', inputSchema: { type: 'object', properties: {} } },
  { name: 'meta_agent_preview', description: 'Render the ad creative copy for a product key without posting anything. Read-only.', inputSchema: { type: 'object', properties: { product: { type: 'string', description: 'product key, e.g. "default" or a product slug' } } } },
  { name: 'meta_agent_post', description: 'Post one creative to the requested platforms (organic). Refused unless the body carries approved:true; without it you get the plan only.', inputSchema: { type: 'object', properties: { body: { type: 'object', description: 'post options: platforms[], product, approved:true, title/text/url/media as supported by metaAgent.post' } }, required: ['body'] } },
  { name: 'meta_agent_campaign', description: 'One creative fanned across every configured platform under a single run id. Refused unless approved:true.', inputSchema: { type: 'object', properties: { body: { type: 'object' } }, required: ['body'] } },
  { name: 'meta_ads_plan', description: 'Build a Meta Marketing API campaign plan (Campaign→AdSet→AdCreative→Ad) without any network call. Read-only.', inputSchema: { type: 'object', properties: { body: { type: 'object' } } } },
  { name: 'meta_ads_launch', description: 'Create the Meta paid ad chain. Every object is created PAUSED; nothing spends here. Needs approved:true for a real run.', inputSchema: { type: 'object', properties: { body: { type: 'object' } }, required: ['body'] } },
  { name: 'meta_ads_activate', description: 'The only path that starts ad spend. Refuses without { confirm: true } from the operator. Call only on an explicit, named instruction.', inputSchema: { type: 'object', properties: { body: { type: 'object', description: 'must include objectId (or id) and confirm:true' } }, required: ['body'] } },
  { name: 'meta_ads_pause', description: 'Pause an existing Meta ad object. Safe direction.', inputSchema: { type: 'object', properties: { body: { type: 'object' } }, required: ['body'] } },
  { name: 'meta_agent_log', description: 'Append-only campaign ledger — one line per platform per run. Read-only.', inputSchema: { type: 'object', properties: { limit: { type: 'number', description: 'how many recent rows (default 20)' } } } },
];

const CALLS = {
  meta_agent_status: () => request('GET', '/api/meta-agent/status'),
  meta_agent_health: () => request('GET', '/api/meta-agent/health'),
  meta_agent_verify: () => request('GET', '/api/meta-agent/verify'),
  meta_agent_preview: (a) => request('GET', '/api/meta-agent/preview' + (a && a.product ? '?product=' + encodeURIComponent(String(a.product)) : '')),
  meta_agent_post: (a) => request('POST', '/api/meta-agent/post', a && a.body ? a.body : {}),
  meta_agent_campaign: (a) => request('POST', '/api/meta-agent/campaign', a && a.body ? a.body : {}),
  meta_ads_plan: (a) => request('POST', '/api/meta-agent/ads/plan', (a && a.body) || {}),
  meta_ads_launch: (a) => request('POST', '/api/meta-agent/ads/launch', (a && a.body) || {}),
  meta_ads_activate: (a) => request('POST', '/api/meta-agent/ads/activate', (a && a.body) || {}),
  meta_ads_pause: (a) => request('POST', '/api/meta-agent/ads/pause', (a && a.body) || {}),
  meta_agent_log: (a) => request('GET', '/api/meta-agent/log' + (a && a.limit ? '?limit=' + Number(a.limit) : '')),
};

function send(obj) { process.stdout.write(JSON.stringify(obj) + '\n'); }

async function handle(msg) {
  const { id, method, params } = msg || {};
  if (method === 'initialize') {
    return send({ jsonrpc: '2.0', id, result: {
      protocolVersion: (params && params.protocolVersion) || '2025-06-18',
      capabilities: { tools: {} },
      serverInfo: { name: 'hakster-meta-agent', version: '1.0.0' },
    } });
  }
  if (method === 'notifications/initialized' || method === 'initialized') return;
  if (method === 'ping') return send({ jsonrpc: '2.0', id, result: {} });
  if (method === 'tools/list') return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    const fn = CALLS[name];
    if (!fn) return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: 'unknown tool: ' + String(name) }], isError: true } });
    let out;
    try { out = await fn(args); } catch (e) { out = { ok: false, error: 'tool_failed', detail: e.message }; }
    let text = JSON.stringify(out, null, 2);
    if (text.length > 20000) text = text.slice(0, 20000) + '\n… (truncated)';
    return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }], isError: !out.ok } });
  }
  if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'method not found: ' + String(method) } });
}

let buf = '';
let pending = 0;
let ended = false;
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch (_) { continue; }
    pending++;
    Promise.resolve(handle(msg)).catch((e) => {
      try { process.stderr.write('mcp handler error: ' + (e && e.stack ? e.stack : String(e)) + '\n'); } catch (_) {}
      try { send({ jsonrpc: '2.0', id: msg && msg.id, error: { code: -32603, message: String((e && e.message) || e) } }); } catch (_) {}
    }).finally(() => {
      pending--;
      if (ended && pending === 0) process.exit(0);
    });
  }
});
// A closed stdin means no more requests, not "cancel the ones in flight".
process.stdin.on('end', () => { ended = true; if (pending === 0) process.exit(0); });
