#!/usr/bin/env node
// Candy Gallery — a brand-new, standalone catalogue browser built ONLY from
// the public scrape in ../data-*/candy.jsonl.
//
// Zero dependencies. Own port. Own directory. Reads its data file at request
// time (cheap; the file is ~200 KB) so a re-scrape is picked up with no restart.
// Serves:  GET /            gallery UI
//          GET /api/characters[?q=&category=&page=&limit=]   JSON
//          GET /api/stats                                    counts
//          GET /img?u=<cdn.candy.ai url>                     image passthrough
//          GET /health

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = process.env.CANDY_DATA
  || path.join(__dirname, '..', 'data-20261214T043951Z', 'candy.jsonl');
const PORT = Number(process.env.CANDY_PORT || 8090);
const HOST = process.env.CANDY_HOST || '0.0.0.0';

// ---- data ------------------------------------------------------------------
let cache = { mtime: 0, rows: [] };

function loadRows() {
  try {
    const st = fs.statSync(DATA_FILE);
    if (st.mtimeMs === cache.mtime && cache.rows.length) return cache.rows;
    const text = fs.readFileSync(DATA_FILE, 'utf8');
    const rows = [];
    for (const line of text.split('\n')) {
      const t = line.trim();
      if (!t) continue;
      try {
        const r = JSON.parse(t);
        if (r && r.ok !== false && r.name && r.slug) rows.push(r);
      } catch { /* skip a torn line */ }
    }
    rows.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    cache = { mtime: st.mtimeMs, rows };
    return rows;
  } catch {
    return cache.rows;
  }
}

function stats(rows) {
  const byCat = {};
  for (const r of rows) byCat[r.category || 'unknown'] = (byCat[r.category || 'unknown'] || 0) + 1;
  return { total: rows.length, byCategory: byCat };
}

// ---- http ------------------------------------------------------------------
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'access-control-allow-origin': '*',
  });
  res.end(body);
}

const CDN_RE = /^https:\/\/cdn\.candy\.ai\/[A-Za-z0-9._-]+$/;

async function proxyImage(req, res, target) {
  if (!CDN_RE.test(target)) { res.writeHead(400); return res.end('bad url'); }
  try {
    const r = await fetch(target, {
      headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36' },
    });
    if (!r.ok) { res.writeHead(r.status); return res.end(); }
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(200, {
      'content-type': r.headers.get('content-type') || 'image/webp',
      'cache-control': 'public, max-age=86400',
      'content-length': buf.length,
    });
    res.end(buf);
  } catch {
    res.writeHead(502);
    res.end('upstream failed');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = url.pathname;

  if (p === '/health') {
    const rows = loadRows();
    return json(res, 200, { ok: true, characters: rows.length, dataFile: DATA_FILE });
  }

  if (p === '/api/stats') {
    return json(res, 200, stats(loadRows()));
  }

  if (p === '/api/characters') {
    const q = (url.searchParams.get('q') || '').toLowerCase().trim();
    const cat = (url.searchParams.get('category') || '').toLowerCase().trim();
    const page = Math.max(1, Number(url.searchParams.get('page') || 1));
    const limit = Math.min(120, Math.max(1, Number(url.searchParams.get('limit') || 48)));
    let rows = loadRows();
    if (cat && cat !== 'all') rows = rows.filter(r => (r.category || '').toLowerCase() === cat);
    if (q) rows = rows.filter(r =>
      (r.name || '').toLowerCase().includes(q) || (r.slug || '').toLowerCase().includes(q));
    const total = rows.length;
    const start = (page - 1) * limit;
    return json(res, 200, {
      total, page, limit,
      pages: Math.max(1, Math.ceil(total / limit)),
      rows: rows.slice(start, start + limit),
    });
  }

  if (p === '/img') {
    return proxyImage(req, res, url.searchParams.get('u') || '');
  }

  if (p === '/' || p === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(PAGE);
  }

  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found');
});

server.listen(PORT, HOST, () => {
  const rows = loadRows();
  console.log(`candy-gallery on http://${HOST}:${PORT}  (${rows.length} characters from ${path.basename(DATA_FILE)})`);
});

// ---- page ------------------------------------------------------------------
const PAGE = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Candy Gallery — live catalogue</title>
<style>
  :root{
    --bg:#0b0b10; --bg2:#12121a; --card:#171722; --line:#26263a;
    --txt:#f2f2f7; --mut:#9a9ab0; --pink:#ff4fa3; --pink2:#c02ea0;
    --gut:20px; --rad:14px;
  }
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:var(--bg);color:var(--txt);
    font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
  header{position:sticky;top:0;z-index:20;background:linear-gradient(180deg,rgba(11,11,16,.98),rgba(11,11,16,.86));
    backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
  .bar{max-width:1400px;margin:0 auto;padding:14px var(--gut);display:flex;gap:12px;align-items:center;flex-wrap:wrap}
  .brand{font-weight:800;font-size:18px;letter-spacing:.3px;
    background:linear-gradient(90deg,var(--pink),#b06bff);-webkit-background-clip:text;background-clip:text;color:transparent;white-space:nowrap}
  .brand small{display:block;font-weight:500;font-size:11px;color:var(--mut);-webkit-text-fill-color:var(--mut)}
  .search{flex:1 1 240px;min-width:180px;position:relative}
  .search input{width:100%;padding:11px 14px;border-radius:999px;border:1px solid var(--line);
    background:var(--bg2);color:var(--txt);font-size:15px;outline:none}
  .search input:focus{border-color:var(--pink)}
  .tabs{display:flex;gap:8px;flex-wrap:wrap}
  .tab{padding:9px 16px;border-radius:999px;border:1px solid var(--line);background:var(--bg2);
    color:var(--mut);font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;min-height:40px;
    display:inline-flex;align-items:center}
  .tab.active{color:#fff;border-color:transparent;background:linear-gradient(90deg,var(--pink),var(--pink2))}
  .tab .n{opacity:.7;margin-left:6px;font-weight:500}
  main{max-width:1400px;margin:0 auto;padding:18px var(--gut) 80px}
  .meta{color:var(--mut);font-size:13px;margin:2px 0 16px}
  .grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}
  .card{background:var(--card);border:1px solid var(--line);border-radius:var(--rad);overflow:hidden;
    cursor:pointer;transition:transform .12s,border-color .12s}
  .card:hover{transform:translateY(-2px);border-color:var(--pink)}
  .thumb{position:relative;aspect-ratio:1/1;background:#000;overflow:hidden}
  .thumb img{width:100%;height:100%;object-fit:cover;display:block}
  .ph{width:100%;height:100%;display:flex;align-items:center;justify-content:center;
    font-size:34px;font-weight:800;color:#fff;
    background:linear-gradient(135deg,var(--pink2),#4a2a6b)}
  .badge{position:absolute;top:8px;left:8px;font-size:11px;font-weight:700;padding:4px 9px;border-radius:999px;
    background:rgba(11,11,16,.8);color:#fff;border:1px solid var(--line);text-transform:capitalize}
  .cname{padding:10px 12px 12px;font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cname small{display:block;font-weight:400;color:var(--mut);font-size:11px;font-family:ui-monospace,monospace}
  .pager{display:flex;gap:10px;justify-content:center;align-items:center;margin-top:22px;flex-wrap:wrap}
  .btn{padding:11px 20px;border-radius:999px;border:1px solid var(--line);background:var(--bg2);
    color:var(--txt);font-weight:600;cursor:pointer;min-height:44px}
  .btn:disabled{opacity:.35;cursor:default}
  .empty{text-align:center;color:var(--mut);padding:60px 20px}
  /* detail */
  .overlay{position:fixed;inset:0;background:rgba(0,0,0,.7);backdrop-filter:blur(6px);z-index:50;
    display:none;align-items:center;justify-content:center;padding:var(--gut)}
  .overlay.show{display:flex}
  .modal{background:var(--bg2);border:1px solid var(--line);border-radius:18px;max-width:720px;width:100%;
    max-height:90vh;overflow:auto;display:grid;grid-template-columns:240px 1fr}
  .modal .pic{background:#000}
  .modal .pic img{width:100%;height:100%;object-fit:cover;display:block}
  .modal .body{padding:22px}
  .modal h2{margin:0 0 4px;font-size:22px}
  .modal .slug{font-family:ui-monospace,monospace;color:var(--mut);font-size:12px;word-break:break-all}
  .kv{margin-top:14px;display:grid;grid-template-columns:auto 1fr;gap:8px 14px;font-size:14px}
  .kv dt{color:var(--mut)}
  .kv dd{margin:0;word-break:break-all}
  .modal a{color:var(--pink);text-decoration:none}
  .close{margin-top:18px}
  @media (max-width:560px){
    :root{--gut:20px}
    .grid{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}
    .modal{grid-template-columns:1fr;max-height:88vh}
    .modal .pic{max-height:44vh}
  }
  @media (min-width:1800px){
    .grid{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}
  }
  /* TV / 10-foot */
  @media (min-width:1900px){
    body{font-size:18px}
    .cname{font-size:16px}
  }
</style>
</head>
<body>
<header>
  <div class="bar">
    <div class="brand">Candy Gallery<small id="sub">live public catalogue</small></div>
    <div class="search"><input id="q" type="search" placeholder="Search by name or slug…" autocomplete="off"></div>
    <div class="tabs" id="tabs"></div>
  </div>
</header>
<main>
  <div class="meta" id="meta">loading…</div>
  <div class="grid" id="grid"></div>
  <div class="empty" id="empty" style="display:none">No characters match that search.</div>
  <div class="pager" id="pager"></div>
</main>
<div class="overlay" id="ov">
  <div class="modal">
    <div class="pic" id="m-pic"><img id="m-img" alt=""></div>
    <div class="body">
      <h2 id="m-name"></h2>
      <div class="slug" id="m-slug"></div>
      <dl class="kv" id="m-kv"></dl>
      <button class="btn close" id="m-close">Close</button>
    </div>
  </div>
</div>
<script>
const $ = s => document.querySelector(s);
let state = { q:'', category:'all', page:1, limit:48 };
let stats = null;

function imgUrl(u){ return u ? '/img?u=' + encodeURIComponent(u) : ''; }

async function boot(){
  try{ stats = await (await fetch('/api/stats')).json(); }catch{ stats={total:0,byCategory:{}}; }
  const cats = [['all','All', stats.total]].concat(
    Object.entries(stats.byCategory).sort().map(([c,n]) => [c, c, n]));
  $('#tabs').innerHTML = cats.map(([id,label,n]) =>
    '<button class="tab'+(id===state.category?' active':'')+'" data-cat="'+id+'">'+
    label+'<span class="n">'+n+'</span></button>').join('');
  $('#tabs').querySelectorAll('.tab').forEach(b => b.onclick = () => {
    state.category = b.dataset.cat; state.page = 1; syncTabs(); load();
  });
  $('#sub').textContent = stats.total + ' characters · scraped live';
  $('#q').addEventListener('input', debounce(e => { state.q = e.target.value; state.page = 1; load(); }, 250));
  $('#m-close').onclick = () => $('#ov').classList.remove('show');
  $('#ov').onclick = e => { if (e.target.id === 'ov') $('#ov').classList.remove('show'); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#ov').classList.remove('show'); });
  load();
}
function syncTabs(){
  $('#tabs').querySelectorAll('.tab').forEach(b =>
    b.classList.toggle('active', b.dataset.cat === state.category));
}
function debounce(fn,ms){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; }

async function load(){
  const p = new URLSearchParams({ q: state.q, category: state.category, page: state.page, limit: state.limit });
  const d = await (await fetch('/api/characters?'+p)).json();
  const grid = $('#grid');
  grid.innerHTML = d.rows.map(r => {
    const im = r.thumb || r.primary_image || '';
    const initials = (r.name || '?').trim().split(/\s+/).map(w => w[0]).slice(0,2).join('').toUpperCase();
    const pic = im
      ? '<img loading="lazy" src="'+imgUrl(im)+'" alt="'+esc(r.name)+'">'
      : '<div class="ph">'+esc(initials)+'</div>';
    return '<div class="card" data-slug="'+esc(r.slug)+'">'+
      '<div class="thumb"><span class="badge">'+esc(r.category||'')+'</span>'+
      pic+'</div>'+
      '<div class="cname">'+esc(r.name)+'<small>#'+esc(String(r.character_id||''))+'</small></div></div>';
  }).join('');
  grid.querySelectorAll('.card').forEach(c => c.onclick = () => openDetail(c.dataset.slug));
  $('#empty').style.display = d.rows.length ? 'none' : 'block';
  $('#meta').textContent = d.total + ' result'+(d.total===1?'':'s')+
    (state.q ? ' for “'+state.q+'”' : '')+' · page '+d.page+' of '+d.pages;
  renderPager(d);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function renderPager(d){
  $('#pager').innerHTML = '';
  if (d.pages <= 1) return;
  const prev = document.createElement('button'); prev.className='btn'; prev.textContent='← Prev'; prev.disabled = d.page<=1;
  prev.onclick = () => { state.page--; load(); };
  const next = document.createElement('button'); next.className='btn'; next.textContent='Next →'; next.disabled = d.page>=d.pages;
  next.onclick = () => { state.page++; load(); };
  $('#pager').append(prev, next);
}
async function openDetail(slug){
  try{
    const d = await (await fetch('/api/characters?q='+encodeURIComponent(slug))).json();
    const r = d.rows.find(x => x.slug === slug) || d.rows[0];
    if(!r) return;
    const im = r.primary_image || r.thumb || '';
    const ini = (r.name||'?').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
    const picEl = document.getElementById('m-pic');
    picEl.innerHTML = im
      ? '<img id="m-img" alt="">'
      : '<div class="ph" style="height:100%">'+esc(ini)+'</div>';
    if (im) $('#m-img').src = imgUrl(im);
    $('#m-name').textContent = r.name;
    $('#m-slug').textContent = r.slug;
    const kv = [
      ['Category', r.category],
      ['Character ID', r.character_id],
      ['Page', '<a href="'+esc(r.url)+'" target="_blank" rel="noopener">open source page ↗</a>'],
      ['Image CDN', 'cdn.candy.ai'],
    ];
    $('#m-kv').innerHTML = kv.map(([k,v]) => '<dt>'+esc(k)+'</dt><dd>'+(k==='Page'?v:esc(String(v??'')))+'</dd>').join('');
    $('#ov').classList.add('show');
  }catch(e){}
}
function esc(s){ return String(s??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
boot();
</script>
</body>
</html>`;
