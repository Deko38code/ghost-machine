#!/usr/bin/env node
/**
 * mail-cli — one-shot client for HaksterAI's email MCP server.
 *
 * Lets a shell (or the muse-agent bridge) use Gmail / Thunderbird / IMAP mail
 * without an MCP tool-call round trip. The heavy lifting stays in
 * server/src/agent/email-mcp-server.cjs; this only speaks JSON-RPC to it.
 *
 *   mail-cli status
 *   mail-cli folders
 *   mail-cli recent [--source gmail|thunderbird|imap] [--folder F] [--query Q] [--limit N]
 *   mail-cli search "QUERY" [--source gmail|thunderbird] [--limit N] [--max-scan-mb N]
 *   mail-cli read REF
 *   mail-cli send --to ADDR [--cc A] [--bcc A] [--subject S] [--text T] [--html H] [--account A]
 *   mail-cli code [--query Q] [--limit N]     newest sign-in codes / magic links ("easy sign in")
 *
 * Options: --json (raw tool result), --quiet, -h/--help
 * Env:
 *   MAIL_MCP_CMD   full command for the server (default: node <haksterAi>/server/src/agent/email-mcp-server.cjs)
 *   MAIL_MCP_SSH   user@host — run the server there over ssh instead (Lenovo → Dell)
 *   MAIL_MCP_TIMEOUT  ms (default 45000)
 *
 * Never prints credentials; the server resolves its own Gmail token in-process.
 */
'use strict';

const { spawn } = require('child_process');
const os = require('os');
const path = require('path');
const fs = require('fs');

const TIMEOUT = Number(process.env.MAIL_MCP_TIMEOUT || 45000);
const DEFAULT_SERVER = '/home/ghost/haksterAi/server/src/agent/email-mcp-server.cjs';

function die(msg) { process.stderr.write('mail-cli: ' + msg + '\n'); process.exit(2); }

function usage() {
  const src = fs.readFileSync(__filename, 'utf8').split('\n');
  process.stdout.write(src.slice(1, 26).map(l => l.replace(/^ \* ?/, '')).join('\n').trimEnd() + '\n');
  process.exit(0);
}

function splitArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') usage();
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) { out.flags[key] = true; }
      else { out.flags[key] = next; i++; }
    } else out._.push(a);
  }
  return out;
}

function resolveCmd() {
  if (process.env.MAIL_MCP_SSH) {
    const cmd = process.env.MAIL_MCP_CMD || ('node ' + DEFAULT_SERVER);
    return ['ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', process.env.MAIL_MCP_SSH, cmd]];
  }
  if (process.env.MAIL_MCP_CMD) {
    const parts = process.env.MAIL_MCP_CMD.split(/\s+/).filter(Boolean);
    return [parts[0], parts.slice(1)];
  }
  if (!fs.existsSync(DEFAULT_SERVER)) {
    // This box has no mail server of its own (e.g. the Lenovo): use the Dell's
    // over ssh stdio instead of failing, so `mail-cli status` works box-agnostic.
    const host = process.env.MAIL_MCP_SSH || process.env.MAIL_MCP_HOST || 'ghost@10.0.0.131';
    if (host) {
      return ['ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', host, 'node ' + DEFAULT_SERVER]];
    }
    die('server not found: ' + DEFAULT_SERVER + ' (set MAIL_MCP_SSH=user@host or MAIL_MCP_CMD)');
  }
  return [process.execPath || 'node', [DEFAULT_SERVER]];
}

function callTool(name, args) {
  return new Promise((resolve, reject) => {
    const [cmd, cmdArgs] = resolveCmd();
    const child = spawn(cmd, cmdArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
    let buf = '';
    let err = '';
    let done = false;
    let nextId = 3;
    const pending = new Map();

    const finish = (fn, val) => { if (done) return; done = true; try { child.kill(); } catch (_) {} fn(val); };
    const timer = setTimeout(() => finish(reject, new Error('timeout after ' + TIMEOUT + 'ms')), TIMEOUT);

    child.stderr.on('data', d => { err += d.toString(); });
    child.on('error', e => { clearTimeout(timer); finish(reject, e); });

    const send = (obj) => { try { child.stdin.write(JSON.stringify(obj) + '\n'); } catch (_) {} };

    child.stdout.on('data', (chunk) => {
      buf += chunk.toString();
      const lines = buf.split('\n');
      buf = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        let msg;
        try { msg = JSON.parse(line); } catch (_) { continue; }
        if (msg.id && pending.has(msg.id)) {
          const { resolve: r, reject: j } = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) j(new Error(msg.error.message || JSON.stringify(msg.error)));
          else r(msg.result);
        }
      }
    });

    child.on('exit', (code) => {
      clearTimeout(timer);
      if (!done) finish(reject, new Error('server exited (' + code + ')' + (err ? ': ' + err.trim().slice(0, 500) : '')));
    });

    const request = (method, params) => new Promise((r, j) => {
      const id = nextId++;
      pending.set(id, { resolve: r, reject: j });
      send({ jsonrpc: '2.0', id, method, params });
    });

    (async () => {
      try {
        await request('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'mail-cli', version: '1.0.0' } });
        send({ jsonrpc: '2.0', method: 'notifications/initialized' });
        const res = await request('tools/call', { name, arguments: args });
        clearTimeout(timer);
        finish(resolve, res);
      } catch (e) {
        clearTimeout(timer);
        finish(reject, e);
      }
    })();
  });
}

function textOf(res) {
  if (!res) return '';
  if (Array.isArray(res.content)) {
    return res.content.map(c => (c && typeof c.text === 'string' ? c.text : JSON.stringify(c))).join('\n');
  }
  return JSON.stringify(res);
}

// Pull likely sign-in codes / magic links out of a message body.
function extractCodes(text) {
  const codes = new Set();
  const links = new Set();
  const body = String(text || '');
  // 4–8 digit codes, not part of a longer number
  for (const m of body.matchAll(/(?<![\d-])(\d{4,8})(?![\d-])/g)) {
    const v = m[1];
    if (/^(19|20)\d{2}$/.test(v)) continue;      // years
    codes.add(v);
  }
  for (const m of body.matchAll(/https?:\/\/[^\s"'<>)]{10,300}/g)) {
    if (/verif|confirm|signin|sign-in|magic|token|auth|activate|login/i.test(m[0])) links.add(m[0]);
  }
  return { codes: [...codes].slice(0, 8), links: [...links].slice(0, 5) };
}

async function main() {
  const { _, flags } = splitArgs(process.argv.slice(2));
  const cmd = _[0];
  if (!cmd) usage();

  const json = !!flags.json;
  const num = (v, d) => (v === undefined ? d : Number(v));

  let tool, args = {};
  switch (cmd) {
    case 'status': tool = 'email_status'; break;
    case 'folders': tool = 'email_folders'; break;
    case 'recent':
      tool = 'email_recent';
      args = {
        source: flags.source || 'thunderbird',
        folder: flags.folder || 'INBOX',
        limit: num(flags.limit, 10),
      };
      if (flags.query) args.query = flags.query;
      if (flags.account) args.account = flags.account;
      break;
    case 'search':
      tool = 'email_search';
      args = { query: _[1] || flags.query || '', source: flags.source || 'thunderbird', limit: num(flags.limit, 20) };
      if (!args.query) die('search needs a query');
      if (flags.folder) args.folder = flags.folder;
      if (flags['max-scan-mb']) args.maxScanMb = Number(flags['max-scan-mb']);
      break;
    case 'read':
      tool = 'email_read';
      args = { ref: _[1] || flags.ref || '' };
      if (!args.ref) die('read needs a message ref');
      break;
    case 'send':
      tool = 'email_send';
      args = { to: flags.to || '', subject: flags.subject || '', text: flags.text || '' };
      if (!args.to) die('send needs --to');
      if (flags.cc) args.cc = flags.cc;
      if (flags.bcc) args.bcc = flags.bcc;
      if (flags.html) args.html = flags.html;
      if (flags.account) args.account = flags.account;
      break;
    case 'code': {
      // Easy sign-in: newest mail, Gmail when actually connected, else local store.
      let gmailOn = false;
      try {
        const st = JSON.parse(textOf(await callTool('email_status', {})));
        gmailOn = !!(st && st.gmail && st.gmail.available);
      } catch (_) { gmailOn = false; }
      const source = flags.source || (gmailOn ? 'gmail' : 'thunderbird');
      const query = flags.query || (source === 'gmail' ? 'newer_than:3d' : '');
      const limit = num(flags.limit, 30);
      const recentArgs = { source, folder: flags.folder || 'INBOX', limit };
      if (query && source === 'gmail') recentArgs.query = query;
      const listText = textOf(await callTool('email_recent', recentArgs));

      let messages = [];
      try { messages = JSON.parse(listText).messages || []; } catch (_) { messages = []; }
      if (!messages.length) {
        // Fall back to a ref scan if the server answered in another shape.
        const refs = [...listText.matchAll(/"ref"\s*:\s*"([^"]+)"/g)].map(m => ({ ref: m[1] }));
        messages = refs;
      }

      const isNewsletter = (m) => /newsletter|digest|spotlight|market ?pulse|mail\.mozilla|nvidia\.com|coinmarketcap|substack|shopify.*(order|shipped)/i
        .test(String((m.subject || '') + ' ' + (m.from || '')));
      const looksAuth = (m) => !isNewsletter(m) &&
        /verif|one[-\s]?time|\botp\b|passcode|security code|sign[-\s]?in|log[-\s]?in|magic link|2fa|two[-\s]?factor|access code|authentication code|your code/i
          .test(String((m.subject || '') + ' ' + (m.from || '')));

      const ranked = messages
        .slice()
        .sort((a, b) => (Date.parse(b.date || 0) || 0) - (Date.parse(a.date || 0) || 0));
      let candidates = ranked.filter(looksAuth).slice(0, 6);

      // Nothing in the newest page: search the store (bounded) for sign-in mail.
      if (!candidates.length && source === 'thunderbird') {
        try {
          const found2 = textOf(await callTool('email_search', {
            query: flags.query || 'verification code', source: 'thunderbird',
            limit: 30, maxScanMb: num(flags['max-scan-mb'], 300),
          }));
          let hits = [];
          try { hits = JSON.parse(found2).messages || []; } catch (_) { hits = []; }
          candidates = hits.filter(looksAuth).slice(0, 6);
        } catch (_) { /* search is best-effort */ }
      }

      const pool = candidates;

      const found = [];
      for (const m of pool) {
        if (!m.ref) continue;
        try {
          const t = textOf(await callTool('email_read', { ref: m.ref }));
          const e = extractCodes(t);
          if (e.codes.length || e.links.length) found.push({ subject: m.subject, from: m.from, date: m.date, ref: m.ref, ...e });
        } catch (_) { /* skip unreadable */ }
      }

      if (json) { process.stdout.write(JSON.stringify({ source, scanned: messages.length, candidates: pool.length, found }, null, 2) + '\n'); return; }
      if (!found.length) {
        process.stdout.write('No sign-in code or magic link found in the newest ' + messages.length + ' messages (' + source + ').\n');
        return;
      }
      for (const f of found) {
        process.stdout.write((f.subject || '(no subject)') + '\n');
        process.stdout.write('  from:  ' + (f.from || '-') + '\n');
        process.stdout.write('  date:  ' + (f.date || '-') + '\n');
        process.stdout.write('  codes: ' + (f.codes.join(', ') || '-') + '\n');
        for (const l of f.links) process.stdout.write('  link:  ' + l + '\n');
      }
      return;
    }
    default:
      usage();
  }

  const res = await callTool(tool, args);
  if (json) { process.stdout.write(JSON.stringify(res, null, 2) + '\n'); return; }
  process.stdout.write(textOf(res).replace(/\s+$/, '') + '\n');
}

main().catch(e => die(e.message || String(e)));
