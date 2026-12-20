#!/usr/bin/env node
/*
 * Muse Harness — optional zero-dependency server.
 *
 * Serves the static harness and persists the video list to videos.json.
 * No npm install, no build step. Node 14+ (uses only core modules).
 *
 *   node server.js                 # 127.0.0.1:5051
 *   MUSE_HARNESS_PORT=5060 node server.js
 *   MUSE_HARNESS_HOST=0.0.0.0 MUSE_HARNESS_PORT=5051 node server.js
 *
 * Routes
 *   GET    /                  static files from this directory (index.html by default)
 *   GET    /health            { ok, mode, videos, collection, corrupt, uptime }
 *   GET    /api/videos        the stored state (same shape the browser keeps in localStorage)
 *   PUT    /api/videos        replace the stored state (validated, atomic, .bak kept)
 *   POST   /api/videos        add one video {id|url, host?, title?, group?, opts?} -> 201 / 409
 *   PATCH  /api/videos/:id    update one video's fields                            -> 200 / 404
 *   DELETE /api/videos/:id    remove one video                                     -> 200 / 404
 *
 * The list file is written with mode 0600 and swapped in with rename(2), so a
 * crash mid-write can never leave a truncated videos.json behind.
 */

'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var os = require('os');

var ROOT = __dirname;
var HOST = process.env.MUSE_HARNESS_HOST || '127.0.0.1';
var PORT = parseInt(process.env.MUSE_HARNESS_PORT || '5051', 10);
var DATA_FILE = path.join(ROOT, 'videos.json');
var BACKUP_FILE = DATA_FILE + '.bak';
var TMP_PREFIX = path.join(ROOT, '.videos.json.');

var MAX_BODY = 2 * 1024 * 1024; // 2 MB
var MAX_VIDEOS = 500;
var STARTED_AT = Date.now();

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.woff2': 'font/woff2'
};

var HOSTS = ['skiv.com', 'muse.ai'];
var ASPECTS = ['16:9', '4:5', '1:1', '9:16'];
var ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{3,63}$/;

/* Mirrors app.js: only options skiv documents are stored or emitted. */
var BOOL_OPTS = [
  'autoplay', 'loop', 'muted', 'logo', 'search',
  'title', 'controls', 'subtitles', 'share', 'resume'
];

var COLL_VIEWS = ['grid', 'tiles', 'list'];
var COLL_SIZES = ['small', 'medium', 'large'];
var COLL_STYLES = ['tiny', 'small', 'large', 'detailed'];
var COLL_SORT_RE = /^-?[A-Za-z0-9_.:-]{1,40}$/;

function emptyCollection() {
  return {
    id: '',
    view: 'grid',
    size: 'medium',
    style: 'small',
    sort: '-uploaded',
    search: true,
    toolbar: true,
    resultAutoplay: false
  };
}

function emptyState() {
  return {
    v: 1,
    updatedAt: new Date().toISOString(),
    defaults: {
      autoplay: false,
      loop: false,
      muted: true,
      logo: true,
      search: true,
      title: true,
      controls: true,
      subtitles: false,
      share: false,
      resume: false,
      start: 0,
      width: '100%'
    },
    collection: emptyCollection(),
    videos: []
  };
}

function bool(v, fallback) {
  if (typeof v === 'boolean') return v;
  if (v === 'true' || v === 1) return true;
  if (v === 'false' || v === 0) return false;
  return fallback;
}

function text(v, max) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function cleanId(raw) {
  var s = String(raw == null ? '' : raw).trim();
  try { s = decodeURIComponent(s); } catch (e) { /* keep as-is */ }
  s = s.replace(/[?#].*$/, '').replace(/\.(mp4|webm|m3u8|mov)$/i, '');
  return ID_RE.test(s) ? s : '';
}

/* "100%" or an integer 120-3840 px; anything else means inherit. */
function cleanWidth(raw) {
  var s = String(raw == null ? '' : raw).trim();
  if (!s) return '';
  if (s === '100%') return '100%';
  var n = parseInt(s.replace(/px$/i, ''), 10);
  if (!isFinite(n) || n < 120 || n > 3840) return '';
  return String(n);
}

function cleanStart(raw) {
  var n = Number(raw);
  if (!isFinite(n) || n <= 0) return 0;
  return Math.round(Math.min(n, 86400));
}

function cleanCollectionId(raw) {
  var s = String(raw == null ? '' : raw).trim();
  if (!s) return '';
  try { s = decodeURIComponent(s); } catch (e) { /* keep as-is */ }
  var m = s.match(/embed-collection\/([A-Za-z0-9][A-Za-z0-9_-]{1,63})/);
  if (m) return m[1];
  s = s.replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '');
  return ID_RE.test(s) ? s : '';
}

function normalizeCollection(raw) {
  var out = emptyCollection();
  if (!raw || typeof raw !== 'object') return out;

  out.id = cleanCollectionId(raw.id);
  if (COLL_VIEWS.indexOf(raw.view) >= 0) out.view = raw.view;
  if (COLL_SIZES.indexOf(raw.size) >= 0) out.size = raw.size;
  if (COLL_STYLES.indexOf(raw.style) >= 0) out.style = raw.style;
  if (typeof raw.sort === 'string' && COLL_SORT_RE.test(raw.sort.trim())) out.sort = raw.sort.trim();
  out.search = bool(raw.search, out.search);
  out.toolbar = bool(raw.toolbar, out.toolbar);
  out.resultAutoplay = bool(raw.resultAutoplay, out.resultAutoplay);
  return out;
}

/* One video, whitelisted field for field — a hand-edited videos.json or a
 * caller's stray keys can never reach the UI. Returns null for no usable id. */
function normalizeVideo(v) {
  if (!v || typeof v !== 'object') return null;
  var id = cleanId(v.id);
  if (!id) return null;

  var opts = {};
  if (v.opts && typeof v.opts === 'object') {
    BOOL_OPTS.forEach(function (k) {
      if (typeof v.opts[k] === 'boolean') opts[k] = v.opts[k];
    });
  }

  return {
    id: id,
    host: HOSTS.indexOf(v.host) >= 0 ? v.host : 'skiv.com',
    title: text(v.title, 200),
    group: text(v.group, 60),
    aspect: ASPECTS.indexOf(v.aspect) >= 0 ? v.aspect : '16:9',
    width: cleanWidth(v.width),
    start: cleanStart(v.start),
    opts: opts,
    addedAt: text(v.addedAt, 40) || new Date().toISOString()
  };
}

function normalizeState(raw) {
  var base = emptyState();
  if (!raw || typeof raw !== 'object') return base;

  var d = raw.defaults && typeof raw.defaults === 'object' ? raw.defaults : {};
  BOOL_OPTS.forEach(function (k) {
    base.defaults[k] = bool(d[k], base.defaults[k]);
  });
  if (isFinite(Number(d.start))) base.defaults.start = cleanStart(d.start);
  var w = cleanWidth(d.width);
  if (w) base.defaults.width = w;

  base.collection = normalizeCollection(raw.collection);

  var videos = Array.isArray(raw.videos) ? raw.videos : [];
  var seen = Object.create(null);
  var out = [];

  for (var i = 0; i < videos.length && out.length < MAX_VIDEOS; i++) {
    var v = normalizeVideo(videos[i]);
    if (!v) continue;
    var dedupe = v.host + ':' + v.id;
    if (seen[dedupe]) continue;
    seen[dedupe] = true;
    out.push(v);
  }

  base.videos = out;
  base.updatedAt = text(raw.updatedAt, 40) || new Date().toISOString();
  return base;
}

/* Accepts a bare ID or a full skiv.com / muse.ai URL, the same shapes the UI
 * accepts. Returns { id, host } or null. */
function parseVideoInput(raw) {
  var input = String(raw == null ? '' : raw).trim();
  input = input.replace(/^[\s<("']+/, '').replace(/[\s>)"']+$/, '');
  if (!input) return null;

  var looksLikeUrl = /[:/?#]/.test(input) || /^[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(input);
  if (!looksLikeUrl) {
    var bare = cleanId(input);
    return bare ? { id: bare, host: null } : null;
  }

  var url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : 'https://' + input);
  } catch (e) {
    return null;
  }

  var h = url.hostname.toLowerCase().replace(/^www\./, '');
  var host = null;
  if (h === 'skiv.com' || /(^|\.)skiv\.com$/.test(h)) host = 'skiv.com';
  else if (h === 'muse.ai' || /(^|\.)muse\.ai$/.test(h)) host = 'muse.ai';
  else return null;

  var segs;
  try {
    segs = url.pathname.split('/').filter(Boolean).map(function (s) { return decodeURIComponent(s); });
  } catch (e) {
    segs = url.pathname.split('/').filter(Boolean);
  }

  var markers = ['embed', 'v', 'videos', 'video', 'watch', 'share', 'player', 'embed-collection'];
  var id = '';
  for (var i = 0; i < segs.length; i++) {
    if (markers.indexOf(segs[i].toLowerCase()) >= 0 && segs[i + 1]) {
      id = cleanId(segs[i + 1]);
      if (id) break;
    }
  }
  if (!id) id = cleanId(segs[segs.length - 1]);
  if (!id) id = cleanId(url.searchParams.get('v') || url.searchParams.get('video'));

  return id ? { id: id, host: host } : null;
}

function readState() {
  try {
    var buf = fs.readFileSync(DATA_FILE, 'utf8');
    return { state: normalizeState(JSON.parse(buf)), existed: true };
  } catch (err) {
    if (err && err.code === 'ENOENT') return { state: emptyState(), existed: false };
    // A corrupt file is reported, never silently overwritten by a read.
    process.stderr.write('[muse-harness] videos.json unreadable: ' + err.message + '\n');
    return { state: emptyState(), existed: false, corrupt: true };
  }
}

var writing = false;

function writeState(next) {
  var json = JSON.stringify(next, null, 2) + '\n';
  var tmp = TMP_PREFIX + process.pid + '.' + Date.now() + '.tmp';

  fs.writeFileSync(tmp, json, { encoding: 'utf8', mode: 0o600 });
  try {
    fs.copyFileSync(DATA_FILE, BACKUP_FILE);
    fs.chmodSync(BACKUP_FILE, 0o600);
  } catch (err) {
    if (!err || err.code !== 'ENOENT') throw err; // first ever write has no backup to keep
  }
  fs.renameSync(tmp, DATA_FILE);
  try { fs.chmodSync(DATA_FILE, 0o600); } catch (e) { /* best effort on odd filesystems */ }
  return next;
}

function sendJson(res, status, body, extraHeaders) {
  var json = JSON.stringify(body);
  var headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  };
  if (extraHeaders) Object.keys(extraHeaders).forEach(function (k) { headers[k] = extraHeaders[k]; });
  res.writeHead(status, headers);
  res.end(json);
}

/* Accumulates a bounded JSON body and hands back the parsed value, replying
 * with 400/413 itself when it cannot. */
function readJson(req, res, cb) {
  var chunks = [];
  var size = 0;
  var done = false;

  req.on('data', function (chunk) {
    if (done) return;
    size += chunk.length;
    if (size > MAX_BODY) {
      done = true;
      sendJson(res, 413, { ok: false, error: 'body too large (2 MB max)' });
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', function () {
    if (done) return;
    done = true;
    var parsed;
    try {
      parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch (e) {
      sendJson(res, 400, { ok: false, error: 'body is not valid JSON' });
      return;
    }
    cb(parsed);
  });

  req.on('error', function () {
    if (done) return;
    done = true;
    if (!res.headersSent) sendJson(res, 400, { ok: false, error: 'request error' });
  });
}

function serveStatic(req, res, pathname) {
  var rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  var target = path.resolve(ROOT, rel);

  // Traversal guard: the resolved path must stay inside ROOT, and the dot
  // prefix stops /videos.json.bak and other sidecars being handed out.
  if (target !== ROOT && target.indexOf(ROOT + path.sep) !== 0) {
    sendJson(res, 403, { ok: false, error: 'forbidden' });
    return;
  }
  var base = path.basename(target);
  if (base.charAt(0) === '.' || /\.bak$/.test(base)) {
    sendJson(res, 404, { ok: false, error: 'not found' });
    return;
  }

  fs.stat(target, function (err, st) {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    var ext = path.extname(target).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(target).pipe(res);
  });
}

/* PATCH /api/videos/:id — merges only the fields a video actually has.
 * id and host identify the row and are never rewritten by a patch. */
function patchVideo(raw, body) {
  var video = normalizeVideo(raw);
  if (!video) return null;

  if (body.title !== undefined) video.title = text(body.title, 200);
  if (body.group !== undefined) video.group = text(body.group, 60);
  if (body.aspect !== undefined && ASPECTS.indexOf(body.aspect) >= 0) video.aspect = body.aspect;
  if (body.width !== undefined) video.width = cleanWidth(body.width);
  if (body.start !== undefined) video.start = cleanStart(body.start);
  if (body.opts && typeof body.opts === 'object') {
    BOOL_OPTS.forEach(function (k) {
      if (typeof body.opts[k] === 'boolean') video.opts[k] = body.opts[k];
    });
  }
  return video;
}

var server = http.createServer(function (req, res) {
  var pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://' + (req.headers.host || HOST)).pathname);
  } catch (e) {
    sendJson(res, 400, { ok: false, error: 'bad request' });
    return;
  }

  if (pathname === '/health') {
    var read = readState();
    sendJson(res, 200, {
      ok: true,
      mode: 'server',
      videos: read.state.videos.length,
      collection: !!read.state.collection.id,
      corrupt: !!read.corrupt,
      uptime: Math.round((Date.now() - STARTED_AT) / 1000)
    });
    return;
  }

  if (pathname === '/api/videos') {
    if (req.method === 'GET' || req.method === 'HEAD') {
      var got = readState();
      sendJson(res, 200, got.state);
      return;
    }

    if (req.method === 'PUT') {
      if (writing) {
        sendJson(res, 409, { ok: false, error: 'another write is in flight' });
        return;
      }
      readJson(req, res, function (parsed) {
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.videos)) {
          sendJson(res, 400, { ok: false, error: 'expected { videos: [...] }' });
          return;
        }
        writing = true;
        try {
          var next = normalizeState(parsed);
          next.updatedAt = new Date().toISOString();
          writeState(next);
          sendJson(res, 200, { ok: true, videos: next.videos.length, updatedAt: next.updatedAt });
        } catch (err) {
          process.stderr.write('[muse-harness] write failed: ' + err.message + '\n');
          sendJson(res, 500, { ok: false, error: 'write failed' });
        } finally {
          writing = false;
        }
      });
      return;
    }

    if (req.method === 'POST') {
      if (writing) {
        sendJson(res, 409, { ok: false, error: 'another write is in flight' });
        return;
      }
      readJson(req, res, function (body) {
        if (!body || typeof body !== 'object') {
          sendJson(res, 400, { ok: false, error: 'expected { id } or { url }' });
          return;
        }
        var parsedInput = parseVideoInput(body.url !== undefined ? body.url : body.id);
        if (!parsedInput) {
          sendJson(res, 400, {
            ok: false,
            error: 'expected a skiv.com / muse.ai URL or a video id (4-64 chars: A-Z a-z 0-9 _ -)'
          });
          return;
        }
        var host = HOSTS.indexOf(body.host) >= 0
          ? body.host
          : (parsedInput.host || 'skiv.com');

        var candidate = normalizeVideo({
          id: parsedInput.id,
          host: host,
          title: body.title,
          group: body.group,
          aspect: body.aspect,
          width: body.width,
          start: body.start,
          opts: body.opts,
          addedAt: new Date().toISOString()
        });
        if (!candidate) {
          sendJson(res, 400, { ok: false, error: 'that id is not usable' });
          return;
        }

        writing = true;
        try {
          var read = readState();
          var next = read.state;
          var duplicate = next.videos.some(function (v) {
            return v.host === candidate.host && v.id === candidate.id;
          });
          if (duplicate) {
            sendJson(res, 409, {
              ok: false,
              error: 'already in the list',
              id: candidate.id,
              host: candidate.host
            });
            return;
          }
          if (next.videos.length >= MAX_VIDEOS) {
            sendJson(res, 409, { ok: false, error: 'the list is full (500 videos max)' });
            return;
          }
          next.videos.push(candidate);
          next.updatedAt = new Date().toISOString();
          writeState(next);
          sendJson(res, 201, {
            ok: true,
            video: candidate,
            videos: next.videos.length,
            updatedAt: next.updatedAt
          });
        } catch (err) {
          process.stderr.write('[muse-harness] write failed: ' + err.message + '\n');
          sendJson(res, 500, { ok: false, error: 'write failed' });
        } finally {
          writing = false;
        }
      });
      return;
    }

    sendJson(res, 405, { ok: false, error: 'method not allowed' },
      { Allow: 'GET, HEAD, PUT, POST' });
    return;
  }

  if (pathname.indexOf('/api/videos/') === 0) {
    if (req.method !== 'PATCH' && req.method !== 'DELETE') {
      sendJson(res, 405, { ok: false, error: 'method not allowed' },
        { Allow: 'PATCH, DELETE' });
      return;
    }
    if (writing) {
      sendJson(res, 409, { ok: false, error: 'another write is in flight' });
      return;
    }

    var raw = pathname.slice('/api/videos/'.length);
    var wantedId = cleanId(raw);
    if (!wantedId) {
      sendJson(res, 400, { ok: false, error: 'that id is not usable' });
      return;
    }
    var wantHost = null;
    try {
      wantHost = new URL(req.url, 'http://' + (req.headers.host || HOST)).searchParams.get('host');
    } catch (e) { /* no host filter */ }

    function locate(state) {
      for (var i = 0; i < state.videos.length; i++) {
        var v = state.videos[i];
        if (v.id !== wantedId) continue;
        if (wantHost && HOSTS.indexOf(wantHost) >= 0 && v.host !== wantHost) continue;
        return i;
      }
      return -1;
    }

    if (req.method === 'DELETE') {
      writing = true;
      try {
        var dState = readState().state;
        var dIndex = locate(dState);
        if (dIndex < 0) {
          sendJson(res, 404, { ok: false, error: 'not found' });
          return;
        }
        var removed = dState.videos.splice(dIndex, 1)[0];
        dState.updatedAt = new Date().toISOString();
        writeState(dState);
        sendJson(res, 200, {
          ok: true,
          removed: removed,
          videos: dState.videos.length,
          updatedAt: dState.updatedAt
        });
      } catch (err) {
        process.stderr.write('[muse-harness] write failed: ' + err.message + '\n');
        sendJson(res, 500, { ok: false, error: 'write failed' });
      } finally {
        writing = false;
      }
      return;
    }

    readJson(req, res, function (body) {
      if (!body || typeof body !== 'object') {
        sendJson(res, 400, { ok: false, error: 'expected an object of fields to change' });
        return;
      }
      writing = true;
      try {
        var pState = readState().state;
        var pIndex = locate(pState);
        if (pIndex < 0) {
          sendJson(res, 404, { ok: false, error: 'not found' });
          return;
        }
        var patched = patchVideo(pState.videos[pIndex], body);
        if (!patched) {
          sendJson(res, 400, { ok: false, error: 'that id is not usable' });
          return;
        }
        pState.videos[pIndex] = patched;
        pState.updatedAt = new Date().toISOString();
        writeState(pState);
        sendJson(res, 200, {
          ok: true,
          video: patched,
          videos: pState.videos.length,
          updatedAt: pState.updatedAt
        });
      } catch (err) {
        process.stderr.write('[muse-harness] write failed: ' + err.message + '\n');
        sendJson(res, 500, { ok: false, error: 'write failed' });
      } finally {
        writing = false;
      }
    });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendJson(res, 405, { ok: false, error: 'method not allowed' }, { Allow: 'GET, HEAD' });
    return;
  }

  serveStatic(req, res, pathname);
});

server.on('error', function (err) {
  if (err && err.code === 'EADDRINUSE') {
    process.stderr.write('[muse-harness] ' + HOST + ':' + PORT + ' is already in use\n');
    process.exit(1);
  }
  process.stderr.write('[muse-harness] server error: ' + (err && err.message) + '\n');
  process.exit(1);
});

server.listen(PORT, HOST, function () {
  var read = readState();
  process.stdout.write(
    'Muse Harness on http://' + HOST + ':' + PORT + '\n' +
    '  data: ' + DATA_FILE + ' (' + read.state.videos.length + ' videos, server mode)\n' +
    '  host: ' + os.hostname() + '\n'
  );
});

['SIGINT', 'SIGTERM'].forEach(function (sig) {
  process.on(sig, function () {
    server.close(function () { process.exit(0); });
    setTimeout(function () { process.exit(0); }, 1500).unref();
  });
});
