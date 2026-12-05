#!/usr/bin/env node
/* ads — the ads-agent CLI for Muse Code on the Lenovo.
 *
 * A thin, owner-gated client of our own server's /api/meta-agent routes. Same
 * server, same spend gate (everything PAUSED, activate needs confirm), same
 * locked model config — this exists so the agent can reach the ad paths with
 * muse.bash, because Muse's MCP tool ids contain dots and the relay's
 * function-calling path mangles them into a bare name the session rejects.
 *
 * Auth: ~/.hakster/config.json (server + apiKey) or HAKSTER_URL/HAKSTER_API_KEY.
 * No key is printed, logged or put in argv.
 *
 *   node ads.mjs status | health | verify | log [limit]
 *   node ads.mjs preview [product]
 *   node ads.mjs plan '<json>'
 *   node ads.mjs post '<json>' | campaign '<json>'
 *   node ads.mjs launch '<json>' --approved
 *   node ads.mjs pause <objectId>
 *   node ads.mjs activate <objectId> --confirm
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
    req.setTimeout(30000, () => { req.destroy(); resolve({ ok: false, error: 'timeout', detail: 'no answer within 30s' }); });
    if (payload) req.write(payload);
    req.end();
  });
}

const argv = process.argv.slice(2);
const cmd = (argv[0] || '').toLowerCase();
const flags = new Set(argv.filter((a) => a.startsWith('--')));
const args = argv.slice(1).filter((a) => !a.startsWith('--'));

function jsonArg(i) {
  const raw = args[i];
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (e) { return { __parse_error: e.message, __raw: raw.slice(0, 200) }; }
}

async function main() {
  let out;
  switch (cmd) {
    case 'status': out = await request('GET', '/api/meta-agent/status'); break;
    case 'health': out = await request('GET', '/api/meta-agent/health'); break;
    case 'verify': out = await request('GET', '/api/meta-agent/verify'); break;
    case 'log': out = await request('GET', '/api/meta-agent/log' + (args[0] ? '?limit=' + Number(args[0]) : '')); break;
    case 'preview': out = await request('GET', '/api/meta-agent/preview' + (args[0] ? '?product=' + encodeURIComponent(args[0]) : '')); break;
    case 'plan': out = await request('POST', '/api/meta-agent/ads/plan', jsonArg(0)); break;
    case 'post': out = await request('POST', '/api/meta-agent/post', jsonArg(0)); break;
    case 'campaign': out = await request('POST', '/api/meta-agent/campaign', jsonArg(0)); break;
    case 'launch': {
      const body = jsonArg(0);
      if (!flags.has('--approved')) {
        out = { ok: false, error: 'approval_required', detail: 'launch needs --approved and a body whose approved:true; nothing was created' };
        break;
      }
      out = await request('POST', '/api/meta-agent/ads/launch', { ...body, approved: true });
      break;
    }
    case 'pause': {
      if (!args[0]) { out = { ok: false, error: 'object_id_required', detail: 'pause <objectId>' }; break; }
      out = await request('POST', '/api/meta-agent/ads/pause', { objectId: args[0] });
      break;
    }
    case 'activate': {
      if (!args[0]) { out = { ok: false, error: 'object_id_required', detail: 'activate <objectId> --confirm' }; break; }
      if (!flags.has('--confirm')) {
        out = { ok: false, error: 'confirm_required', detail: 'activate spends money: pass --confirm and the exact objectId' };
        break;
      }
      out = await request('POST', '/api/meta-agent/ads/activate', { objectId: args[0], confirm: true });
      break;
    }
    default:
      out = { ok: false, error: 'usage', detail: 'commands: status health verify log preview plan post campaign launch pause activate' };
  }
  process.stdout.write(JSON.stringify(out, null, 2) + '\n');
  const failed = out && (out.ok === false || out.error || (out.httpStatus && out.httpStatus >= 400));
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  process.stdout.write(JSON.stringify({ ok: false, error: 'cli_failed', detail: String(e && e.message || e) }) + '\n');
  process.exit(1);
});
