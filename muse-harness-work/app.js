/* Muse Harness — standalone admin harness.
   No build step. Vanilla JS. Works static-hosted (localStorage) or under server.js (videos.json). */
(function () {
  'use strict';

  var LS_KEY = 'muse-harness.v1';
  var API = 'api/videos';
  var MAX_VIDEOS = 500;

  var HOSTS = ['skiv.com', 'muse.ai'];
  var ASPECTS = ['16:9', '4:5', '1:1', '9:16'];

  /* Only options skiv documents are offered and emitted (see skiv.com/llms-full.txt):
     mute is volume=0, controls-off is style=no-controls, and width is CSS plus data-width. */
  var BOOL_OPTS = [
    'autoplay', 'loop', 'muted', 'logo', 'search',
    'title', 'controls', 'subtitles', 'share', 'resume'
  ];

  var WIDTHS = ['100%', '960', '800', '720', '640', '480'];

  var DEFAULTS = {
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
  };

  var COLL_VIEWS = ['grid', 'tiles', 'list'];
  var COLL_SIZES = ['small', 'medium', 'large'];
  var COLL_STYLES = ['tiny', 'small', 'large', 'detailed'];
  var COLL_SORTS = ['-uploaded', 'uploaded', 'title', '-title', 'duration', '-duration'];

  var COLLECTION_DEFAULTS = {
    id: '',
    view: 'grid',
    size: 'medium',
    style: 'small',
    sort: '-uploaded',
    search: true,
    toolbar: true,
    resultAutoplay: false
  };

  /* embed-search contains the player; the two scripts must never load on one page. */
  var EMBED_PLAYER = 'https://skiv.com/static/js/embed-player.min.js';
  var EMBED_SEARCH = 'https://skiv.com/static/js/embed-search.min.js';

  var ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{3,63}$/;

  var state = {
    v: 1,
    updatedAt: '',
    defaults: copy(DEFAULTS),
    collection: copy(COLLECTION_DEFAULTS),
    videos: []
  };
  var serverMode = false;
  var query = '';
  var hostFilter = 'all';
  var putTimer = null;
  var srcTimers = {};

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function copy(o) {
    var out = {};
    for (var k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k]; }
    return out;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function timeNow() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
  }

  /* ---------------- parsing ---------------- */

  function hostKind(hostname) {
    var h = String(hostname || '').toLowerCase().replace(/^www\./, '');
    if (h === 'skiv.com' || /(^|\.)skiv\.com$/.test(h)) return 'skiv.com';
    if (h === 'muse.ai' || /(^|\.)muse\.ai$/.test(h)) return 'muse.ai';
    return null;
  }

  function cleanId(raw) {
    var s = String(raw || '').trim();
    try { s = decodeURIComponent(s); } catch (e) { /* keep as-is */ }
    s = s.replace(/[?#].*$/, '').replace(/\.(mp4|webm|m3u8|mov)$/i, '');
    return ID_RE.test(s) ? s : '';
  }

  function parseInput(raw, hostChoice) {
    var text = String(raw == null ? '' : raw).trim();
    if (!text) return { error: 'Nothing to add.' };

    text = text.replace(/^[\s<("']+/, '').replace(/[\s>)"']+$/, '');
    if (!text) return { error: 'Nothing to add.' };

    var looksLikeUrl = /[:/?#]/.test(text) || /^[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(text);

    if (!looksLikeUrl) {
      var bare = cleanId(text);
      if (!bare) return { error: 'That is not a usable video ID.' };
      return { id: bare, host: hostChoice && hostChoice !== 'auto' ? hostChoice : 'skiv.com', warn: '' };
    }

    var url;
    try {
      url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : 'https://' + text);
    } catch (e) {
      return { error: 'That URL could not be read.' };
    }

    var detected = hostKind(url.hostname);
    var segs;
    try {
      segs = url.pathname.split('/').filter(Boolean).map(function (s) { return decodeURIComponent(s); });
    } catch (e) {
      segs = url.pathname.split('/').filter(Boolean);
    }

    var id = '';
    var markers = ['embed', 'v', 'videos', 'video', 'watch', 'share', 'player'];

    for (var i = 0; i < segs.length - 1 && !id; i++) {
      if (markers.indexOf(segs[i].toLowerCase()) !== -1) {
        id = cleanId(segs[i + 1]);
      }
    }

    if (!id) {
      var q = url.searchParams;
      ['svid', 'id', 'v', 'video', 'vid'].forEach(function (k) {
        if (!id && q.get(k)) id = cleanId(q.get(k));
      });
    }

    if (!id) {
      for (var j = segs.length - 1; j >= 0 && !id; j--) {
        if (segs[j].toLowerCase() !== 'embed') id = cleanId(segs[j]);
      }
    }

    if (!id) return { error: 'No video ID found in that URL.' };

    var host = hostChoice && hostChoice !== 'auto' ? hostChoice : (detected || 'skiv.com');
    var warn = '';
    if (!detected && (!hostChoice || hostChoice === 'auto')) {
      warn = 'Host not recognised in that URL — added as skiv.com.';
    }

    return { id: id, host: host, warn: warn };
  }

  /* ---------------- state shape ---------------- */

  function normalizeVideo(v) {
    if (!v || typeof v !== 'object') return null;
    var id = cleanId(v.id);
    if (!id) return null;

    var host = HOSTS.indexOf(v.host) !== -1 ? v.host : 'skiv.com';
    var aspect = ASPECTS.indexOf(v.aspect) !== -1 ? v.aspect : '16:9';

    var opts = {};
    if (v.opts && typeof v.opts === 'object') {
      BOOL_OPTS.forEach(function (k) {
        if (typeof v.opts[k] === 'boolean') opts[k] = v.opts[k];
      });
    }

    var start = Math.max(0, Math.round(Number(v.start) || 0));

    return {
      id: id,
      host: host,
      title: String(v.title == null ? '' : v.title).slice(0, 200),
      group: String(v.group == null ? '' : v.group).slice(0, 60),
      aspect: aspect,
      width: cleanWidth(v.width),
      start: start,
      opts: opts,
      addedAt: typeof v.addedAt === 'string' ? v.addedAt : ''
    };
  }

  /* Width is either the literal "100%" or an integer 120-3840 (px). Blank means inherit. */
  function cleanWidth(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    if (s === '100%') return '100%';
    var n = parseInt(s.replace(/px$/i, ''), 10);
    if (!isFinite(n) || n < 120 || n > 3840) return '';
    return String(n);
  }

  function effectiveWidth(video) {
    return cleanWidth(video.width) || cleanWidth(state.defaults.width) || '100%';
  }

  function cleanCollectionId(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    try { s = decodeURIComponent(s); } catch (e) { /* keep as-is */ }
    var m = s.match(/embed-collection\/([A-Za-z0-9_-]{2,64})/);
    if (m) return m[1];
    s = s.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop() || '';
    return /^[A-Za-z0-9][A-Za-z0-9_-]{1,63}$/.test(s) ? s : '';
  }

  function normalizeCollection(raw) {
    var out = copy(COLLECTION_DEFAULTS);
    if (!raw || typeof raw !== 'object') return out;
    out.id = cleanCollectionId(raw.id);
    if (COLL_VIEWS.indexOf(raw.view) !== -1) out.view = raw.view;
    if (COLL_SIZES.indexOf(raw.size) !== -1) out.size = raw.size;
    if (COLL_STYLES.indexOf(raw.style) !== -1) out.style = raw.style;
    if (COLL_SORTS.indexOf(raw.sort) !== -1) out.sort = raw.sort;
    ['search', 'toolbar', 'resultAutoplay'].forEach(function (k) {
      if (typeof raw[k] === 'boolean') out[k] = raw[k];
    });
    return out;
  }

  function normalizeState(raw) {
    var out = {
      v: 1,
      updatedAt: '',
      defaults: copy(DEFAULTS),
      collection: copy(COLLECTION_DEFAULTS),
      videos: []
    };
    if (!raw || typeof raw !== 'object') return out;

    if (raw.defaults && typeof raw.defaults === 'object') {
      BOOL_OPTS.forEach(function (k) {
        if (typeof raw.defaults[k] === 'boolean') out.defaults[k] = raw.defaults[k];
      });
      if (isFinite(Number(raw.defaults.start))) out.defaults.start = Math.max(0, Math.round(Number(raw.defaults.start)));
      var w = cleanWidth(raw.defaults.width);
      if (w) out.defaults.width = w;
    }

    out.collection = normalizeCollection(raw.collection);

    if (Array.isArray(raw.videos)) {
      raw.videos.slice(0, MAX_VIDEOS).forEach(function (v) {
        var n = normalizeVideo(v);
        if (n) out.videos.push(n);
      });
    }

    if (typeof raw.updatedAt === 'string') out.updatedAt = raw.updatedAt;
    return out;
  }

  function effectiveOpts(video) {
    var merged = copy(state.defaults);
    for (var k in video.opts) {
      if (Object.prototype.hasOwnProperty.call(video.opts, k)) merged[k] = video.opts[k];
    }
    return merged;
  }

  function effectiveStart(video) {
    return Math.max(0, Math.round(Number(video.start) || 0));
  }

  /* ---------------- embed URL ---------------- */

  /* Only parameters skiv documents on /embed/{svid}. There is no muted param:
     volume=0 starts muted. controls is a name list, so "off" is style=no-controls. */
  function embedParams(video) {
    var opts = effectiveOpts(video);
    var parts = [];

    if (opts.autoplay) parts.push('autoplay=1');
    if (opts.loop) parts.push('loop=1');
    if (opts.muted) parts.push('volume=0');
    if (!opts.title) parts.push('title=0');
    if (!opts.search) parts.push('search=0');
    if (!opts.logo) parts.push('logo=0');
    if (!opts.controls) parts.push('style=no-controls');
    if (opts.subtitles) parts.push('subtitles=auto');
    if (opts.share) parts.push('share=1');
    if (opts.resume) parts.push('resume=1');

    var start = effectiveStart(video);
    if (start > 0) parts.push('start=' + start);

    return parts;
  }

  function embedUrl(video) {
    var parts = embedParams(video);
    return 'https://skiv.com/embed/' + encodeURIComponent(video.id) + (parts.length ? '?' + parts.join('&') : '');
  }

  function embedFor(video) {
    if (video.host === 'muse.ai') {
      return {
        frameable: false,
        url: 'https://muse.ai/embed/' + encodeURIComponent(video.id),
        page: 'https://muse.ai/v/' + encodeURIComponent(video.id),
        reason: 'muse.ai sends X-Frame-Options: SAMEORIGIN and frame-ancestors \'self\', so it cannot be iframed.'
      };
    }

    return {
      frameable: true,
      url: embedUrl(video),
      page: 'https://skiv.com/v/' + encodeURIComponent(video.id),
      reason: ''
    };
  }

  function frameStyle(video) {
    var w = effectiveWidth(video);
    var width = w === '100%' ? '100%' : w + 'px';
    return 'width:' + width + ';max-width:100%;aspect-ratio:' +
      video.aspect.replace(':', '/') + ';border:0';
  }

  function iframeCode(video) {
    var e = embedFor(video);
    var title = (video.title || video.id) + ' — ' + video.host;
    return '<iframe src="' + e.url + '" title="' + title.replace(/"/g, '&quot;') + '" ' +
      'loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen ' +
      'style="' + frameStyle(video) + '"></iframe>';
  }

  /* Script embed: documented data-* attributes on .skiv-video-player plus the
     player script once per page. skiv documents no attribute for hiding controls
     in script mode, so that one option is iframe-only and is left out here. */
  function scriptCode(video) {
    if (video.host !== 'skiv.com') return '';

    var opts = effectiveOpts(video);
    var attrs = ['data-video="' + video.id + '"', 'data-width="' + effectiveWidth(video) + '"'];

    if (opts.autoplay) attrs.push('data-autoplay="1"');
    if (opts.loop) attrs.push('data-loop="1"');
    if (opts.muted) attrs.push('data-volume="0"');
    if (!opts.title) attrs.push('data-title="0"');
    if (!opts.logo) attrs.push('data-logo="0"');
    if (!opts.search) attrs.push('data-search="0"');
    if (opts.share) attrs.push('data-share="1"');
    if (opts.resume) attrs.push('data-resume="1"');
    if (opts.subtitles) attrs.push('data-subtitles="auto"');

    var start = effectiveStart(video);
    if (start > 0) attrs.push('data-start="' + start + '"');

    return '<div class="skiv-video-player" ' + attrs.join(' ') + '></div>\n' +
      '<script src="' + EMBED_PLAYER + '" async><\/script>';
  }

  function playlistIds() {
    return state.videos.filter(function (v) { return v.host === 'skiv.com'; })
      .map(function (v) { return v.id; });
  }

  function playlistCode() {
    var ids = playlistIds();
    if (!ids.length) return '';
    return '<div class="skiv-video-player" data-playlist="' + ids.join(',') + '" data-width="100%"></div>\n' +
      '<script src="' + EMBED_PLAYER + '" async><\/script>';
  }

  function collectionParams() {
    var c = state.collection;
    var parts = [];
    if (c.view !== 'grid') parts.push('view=' + encodeURIComponent(c.view));
    if (c.size !== 'medium') parts.push('size=' + encodeURIComponent(c.size));
    if (c.style !== 'small') parts.push('style=' + encodeURIComponent(c.style));
    if (c.sort !== '-uploaded') parts.push('sort=' + encodeURIComponent(c.sort));
    if (!c.search) parts.push('search=0');
    if (!c.toolbar) parts.push('toolbar=0');
    if (c.resultAutoplay) parts.push('result_autoplay=1');
    return parts;
  }

  function collectionIframe() {
    var c = state.collection;
    if (!c.id) return '';
    var parts = collectionParams();
    return '<iframe src="https://skiv.com/embed-collection/' + encodeURIComponent(c.id) +
      (parts.length ? '?' + parts.join('&') : '') + '" title="Video collection" loading="lazy" ' +
      'allow="autoplay; fullscreen; picture-in-picture" allowfullscreen ' +
      'style="width:100%;aspect-ratio:16/9;border:0"></iframe>';
  }

  function collectionScript() {
    var c = state.collection;
    if (!c.id) return '';

    var opts = {
      collection: c.id,
      containerResults: '#skiv-results',
      view: c.view,
      size: c.size,
      style: c.style,
      sort: c.sort,
      toolbar: !!c.toolbar,
      search: !!c.search,
      resultAutoplay: !!c.resultAutoplay
    };
    if (c.search) opts.containerInput = '#skiv-search';

    var json;
    try { json = JSON.stringify(opts, null, 2); }
    catch (e) { return ''; }

    return '<div id="skiv-search"></div>\n' +
      '<div id="skiv-player"></div>\n' +
      '<div id="skiv-results"></div>\n' +
      '<script src="' + EMBED_SEARCH + '" async><\/script>\n' +
      '<script>\n' +
      '  window.addEventListener("load", function () {\n' +
      '    if (!window.SkivCollection) { console.error("SkivCollection did not load"); return; }\n' +
      '    window.skiv = new SkivCollection(' + json + ');\n' +
      '  });\n' +
      '<\/script>';
  }

  /* ---------------- rendering ---------------- */

  function aspectClass(video) {
    return 'r-' + video.aspect.replace(':', '-');
  }

  function visible(video) {
    if (hostFilter !== 'all' && video.host !== hostFilter) return false;
    if (!query) return true;
    var hay = (video.title + ' ' + video.group + ' ' + video.host + ' ' + video.id).toLowerCase();
    return hay.indexOf(query) !== -1;
  }

  function cardHtml(video, index) {
    var e = embedFor(video);
    var opts = effectiveOpts(video);
    var start = effectiveStart(video);
    var title = video.title || video.id;

    var w = effectiveWidth(video);
    var frameCss = w === '100%' ? '' : ' style="max-width:' + w + 'px;margin:0 auto"';

    var frame;
    if (e.frameable) {
      frame = '<div class="frame ' + aspectClass(video) + '"' + frameCss + '>' +
        '<iframe src="' + esc(e.url) + '" title="' + esc(title) + '" loading="lazy" ' +
        'allow="autoplay; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
        '</div>';
    } else {
      frame = '<div class="frame ' + aspectClass(video) + '"' + frameCss + '>' +
        '<div class="blocked"><strong>Preview blocked by muse.ai</strong>' +
        '<span>muse.ai refuses to be embedded (<code>X-Frame-Options: SAMEORIGIN</code>).</span>' +
        '<span>Launch it from the Open button below.</span></div>' +
        '</div>';
    }

    var tags = '';
    if (opts.autoplay) tags += '<span class="tag on">autoplay</span>';
    if (opts.loop) tags += '<span class="tag on">loop</span>';
    if (opts.muted) tags += '<span class="tag">muted</span>';
    if (!opts.search) tags += '<span class="tag">search off</span>';
    if (!opts.logo) tags += '<span class="tag">logo off</span>';
    if (w !== '100%') tags += '<span class="tag">' + w + 'px</span>';
    if (start > 0) tags += '<span class="tag">start ' + start + 's</span>';

    var optBoxes = BOOL_OPTS.map(function (k) {
      return '<label class="opt"><input type="checkbox" data-opt="' + k + '"' + (opts[k] ? ' checked' : '') + '>' +
        '<span>' + k + '</span></label>';
    }).join('');

    var aspectOpts = ASPECTS.map(function (a) {
      return '<option value="' + a + '"' + (a === video.aspect ? ' selected' : '') + '>' + a + '</option>';
    }).join('');

    var widthOpts = '<option value=""' + (video.width ? '' : ' selected') + '>Inherit (' + esc(state.defaults.width) + ')</option>' +
      WIDTHS.map(function (ww) {
        return '<option value="' + ww + '"' + (ww === video.width ? ' selected' : '') + '>' +
          (ww === '100%' ? 'Full width' : ww + ' px') + '</option>';
      }).join('');

    return '<article class="card" data-id="' + esc(video.id) + '" data-host="' + esc(video.host) + '" data-index="' + index + '">' +
      '<div class="card-head">' +
        '<span class="host-badge' + (video.host === 'muse.ai' ? ' muse' : '') + '">' + esc(video.host) + '</span>' +
        '<span class="card-title" title="' + esc(title) + '">' + esc(title) + '</span>' +
        (video.group ? '<span class="card-group" title="' + esc(video.group) + '">' + esc(video.group) + '</span>' : '') +
      '</div>' +
      frame +
      '<div class="card-meta"><span class="vid" title="' + esc(video.id) + '">' + esc(video.id) + '</span>' + tags + '</div>' +
      '<div class="card-actions">' +
        '<button class="btn tiny primary" data-act="preview" type="button">Preview</button>' +
        '<button class="btn tiny" data-act="copy" type="button">Copy iframe</button>' +
        '<button class="btn tiny" data-act="copy-script" type="button">Copy script</button>' +
        '<button class="btn tiny" data-act="edit" type="button">Edit</button>' +
        '<span class="spacer"></span>' +
        '<button class="btn tiny ghost" data-act="up" type="button" aria-label="Move up">↑</button>' +
        '<button class="btn tiny ghost" data-act="down" type="button" aria-label="Move down">↓</button>' +
        '<button class="btn tiny ghost" data-act="open" type="button">Open ↗</button>' +
        '<button class="btn tiny danger-ghost" data-act="remove" type="button">Remove</button>' +
      '</div>' +
      '<div class="edit">' +
        '<div class="two">' +
          '<label class="field"><span>Title</span><input type="text" data-field="title" value="' + esc(video.title) + '" placeholder="' + esc(video.id) + '"></label>' +
          '<label class="field"><span>Group</span><input type="text" data-field="group" value="' + esc(video.group) + '" placeholder="optional"></label>' +
        '</div>' +
        '<div class="two">' +
          '<label class="field"><span>Aspect</span><select data-field="aspect">' + aspectOpts + '</select></label>' +
          '<label class="field"><span>Width</span><select data-field="width">' + widthOpts + '</select></label>' +
        '</div>' +
        '<label class="field"><span>Start at (seconds)</span><input type="number" min="0" step="1" data-field="start" value="' + start + '"></label>' +
        '<div class="field"><span>Player options</span><div class="opt-grid">' + optBoxes + '</div></div>' +
        '<div class="bulk-actions">' +
          '<button class="btn tiny ghost" data-act="reset-opts" type="button">Use defaults</button>' +
          '<span class="hint">Only documented skiv options are sent: mute is <code>volume=0</code>, controls off is <code>style=no-controls</code>, and off is explicit for title/search/logo. Width and aspect change the frame only.</span>' +
        '</div>' +
      '</div>' +
      '</article>';
  }

  function render() {
    var grid = $('#grid');
    var empty = $('#empty');
    var list = state.videos;

    grid.innerHTML = list.map(cardHtml).join('');

    var shown = 0;
    $$('.card', grid).forEach(function (card) {
      var id = card.getAttribute('data-id');
      var host = card.getAttribute('data-host');
      var video = findVideo(id, host);
      var vis = video ? visible(video) : false;
      card.classList.toggle('is-hidden', !vis);
      if (vis) shown++;
    });

    empty.hidden = shown !== 0;
    if (list.length && !shown) {
      empty.hidden = false;
      $('h2', empty).textContent = 'Nothing matches';
      $('p', empty).textContent = 'No video matches "' + (query || hostFilter) + '". Clear the filter to see all ' + list.length + '.';
    } else if (!list.length) {
      $('h2', empty).textContent = 'No videos yet';
      $('p', empty).textContent = 'Paste a Skiv or Muse URL above. Skiv embeds preview live in the iframe; Muse entries are kept as launch links because muse.ai refuses to be framed (X-Frame-Options: SAMEORIGIN).';
    }

    $('#count').textContent = shown === list.length
      ? list.length + (list.length === 1 ? ' video' : ' videos')
      : shown + ' of ' + list.length + ' shown';

    syncCollectionUI();
  }

  function findVideo(id, host) {
    for (var i = 0; i < state.videos.length; i++) {
      if (state.videos[i].id === id && (!host || state.videos[i].host === host)) return state.videos[i];
    }
    return null;
  }

  function cardFor(video) {
    return $$('.card').filter(function (c) {
      return c.getAttribute('data-id') === video.id && c.getAttribute('data-host') === video.host;
    })[0] || null;
  }

  /* ---------------- persistence ---------------- */

  function setSaveChip(text, kind) {
    var chip = $('#save-chip');
    chip.textContent = text;
    chip.classList.toggle('is-bad', kind === 'bad');
    chip.classList.toggle('is-server', kind === 'server');
  }

  function setModeChip() {
    var chip = $('#mode-chip');
    chip.textContent = serverMode ? 'server mode' : 'client mode';
    chip.classList.toggle('is-server', serverMode);
    $('#foot-mode').textContent = serverMode
      ? 'Server mode keeps the list in videos.json on disk (atomic write, .bak kept).'
      : 'Client mode keeps the list in this browser (localStorage). Start server.js to persist to videos.json.';
  }

  function persist() {
    state.updatedAt = new Date().toISOString();

    if (!serverMode) {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(state));
        setSaveChip('saved ' + timeNow());
      } catch (e) {
        setSaveChip('browser storage full', 'bad');
      }
      return;
    }

    setSaveChip('saving…', 'server');
    clearTimeout(putTimer);
    putTimer = setTimeout(putNow, 350);
  }

  function putNow() {
    fetch(API, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(state)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function () {
      setSaveChip('saved to videos.json · ' + timeNow(), 'server');
    }).catch(function (err) {
      setSaveChip('save failed: ' + err.message, 'bad');
    });
  }

  /* ---------------- actions ---------------- */

  function addOne(raw, hostChoice, quiet) {
    var parsed = parseInput(raw, hostChoice);
    if (parsed.error) {
      if (!quiet) toast(parsed.error, true);
      return false;
    }

    if (findVideo(parsed.id, parsed.host)) {
      if (!quiet) toast('Already in the list: ' + parsed.id, true);
      return false;
    }

    if (state.videos.length >= MAX_VIDEOS) {
      if (!quiet) toast('List is full (' + MAX_VIDEOS + ' videos).', true);
      return false;
    }

    state.videos.push({
      id: parsed.id,
      host: parsed.host,
      title: '',
      group: '',
      aspect: '16:9',
      width: '',
      start: 0,
      opts: {},
      addedAt: new Date().toISOString()
    });

    if (!quiet && parsed.warn) toast(parsed.warn, true);
    return true;
  }

  function removeVideo(video) {
    var i = state.videos.indexOf(video);
    if (i === -1) return;
    state.videos.splice(i, 1);
    persist();
    render();
    toast('Removed ' + video.id);
  }

  function moveVideo(video, delta) {
    var i = state.videos.indexOf(video);
    var j = i + delta;
    if (i === -1 || j < 0 || j >= state.videos.length) return;
    state.videos[i] = state.videos[j];
    state.videos[j] = video;
    persist();
    render();
  }

  function refreshSrc(video) {
    var card = cardFor(video);
    if (!card) return;
    var iframe = $('iframe', card);
    if (!iframe) return;

    var key = video.host + ':' + video.id;
    clearTimeout(srcTimers[key]);
    srcTimers[key] = setTimeout(function () {
      var e = embedFor(video);
      if (iframe.getAttribute('src') !== e.url) iframe.setAttribute('src', e.url);
    }, 420);
  }

  function refreshMeta(video) {
    var card = cardFor(video);
    if (!card) return;
    var frame = $('.frame', card);
    if (!frame) return;

    ASPECTS.forEach(function (a) { frame.classList.remove('r-' + a.replace(':', '-')); });
    frame.classList.add(aspectClass(video));

    var w = effectiveWidth(video);
    frame.style.maxWidth = w === '100%' ? '' : w + 'px';
    frame.style.margin = w === '100%' ? '' : '0 auto';
  }

  /* ---------------- copy / toast / modal ---------------- */

  function toast(message, bad) {
    var el = $('#toast');
    el.textContent = message;
    el.classList.toggle('bad', !!bad);
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 3200);
  }

  function copyText(text, label) {
    function done() { toast(label + ' copied'); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
      done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function openModal(title, html) {
    $('#modal-title').textContent = title;
    $('#modal-body').innerHTML = html;
    $('#modal').hidden = false;
  }

  function closeModal() {
    $('#modal').hidden = true;
    $('#modal-body').innerHTML = '';
  }

  function previewVideo(video) {
    var e = embedFor(video);
    var shellClass = 'preview-shell' + (video.aspect === '9:16' ? ' v' : '');

    var shell;
    if (e.frameable) {
      shell = '<div class="' + shellClass + '"><iframe src="' + esc(e.url) + '" title="' + esc(video.title || video.id) + '" ' +
        'allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>';
    } else {
      shell = '<div class="preview-shell"><div class="blocked" style="position:static;aspect-ratio:16/9;border-radius:9px">' +
        '<strong>muse.ai cannot be embedded</strong><span>' + esc(e.reason) + '</span>' +
        '<a class="btn tiny" href="' + esc(e.page) + '" target="_blank" rel="noopener noreferrer">Open on muse.ai ↗</a>' +
        '</div></div>';
    }

    var script = scriptCode(video);

    openModal('Preview · ' + (video.title || video.id),
      shell +
      '<div class="two"><div class="field"><span>Embed URL</span><pre class="code">' + esc(e.url) + '</pre></div>' +
      '<div class="field"><span>Page URL</span><pre class="code">' + esc(e.page) + '</pre></div></div>' +
      '<div class="field"><span>Iframe snippet</span><pre class="code">' + esc(iframeCode(video)) + '</pre></div>' +
      (script ? '<div class="field"><span>Script snippet (embed-player.min.js)</span><pre class="code">' + esc(script) + '</pre></div>' : '') +
      '<div class="bulk-actions"><button class="btn tiny primary" data-copy="url" type="button">Copy embed URL</button>' +
      '<button class="btn tiny" data-copy="code" type="button">Copy iframe HTML</button>' +
      (script ? '<button class="btn tiny" data-copy="script" type="button">Copy script HTML</button>' : '') +
      '<button class="btn tiny ghost" data-copy="page" type="button">Copy page URL</button></div>');

    var body = $('#modal-body');
    body.setAttribute('data-url', e.url);
    body.setAttribute('data-code', iframeCode(video));
    body.setAttribute('data-script', script);
    body.setAttribute('data-page', e.page);
  }

  /* ---------------- import / export ---------------- */

  function exportJson() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'muse-harness-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      document.body.removeChild(a);
    }, 800);
    toast('Exported ' + state.videos.length + ' videos');
  }

  function importJson(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var data;
      try { data = JSON.parse(String(reader.result)); }
      catch (e) { toast('That file is not valid JSON.', true); return; }

      var incoming = normalizeState(data);
      if (!incoming.videos.length) { toast('That file has no videos in it.', true); return; }

      var added = 0;
      incoming.videos.forEach(function (v) {
        if (findVideo(v.id, v.host)) return;
        if (state.videos.length >= MAX_VIDEOS) return;
        state.videos.push(v);
        added++;
      });

      if (data.defaults && typeof data.defaults === 'object') {
        BOOL_OPTS.forEach(function (k) {
          if (typeof data.defaults[k] === 'boolean') state.defaults[k] = data.defaults[k];
        });
        var iw = cleanWidth(data.defaults.width);
        if (iw) state.defaults.width = iw;
      }

      if (data.collection && typeof data.collection === 'object') {
        state.collection = normalizeCollection(data.collection);
      }

      persist();
      render();
      toast(added ? 'Imported ' + added + ' new video' + (added === 1 ? '' : 's') : 'Nothing new in that file');
    };
    reader.readAsText(file);
  }

  /* ---------------- defaults modal ---------------- */

  function openDefaults() {
    var optBoxes = BOOL_OPTS.map(function (k) {
      return '<label class="opt"><input type="checkbox" data-dopt="' + k + '"' + (state.defaults[k] ? ' checked' : '') + '>' +
        '<span>' + k + '</span></label>';
    }).join('');

    var widthOpts = WIDTHS.map(function (ww) {
      return '<option value="' + ww + '"' + (ww === state.defaults.width ? ' selected' : '') + '>' +
        (ww === '100%' ? 'Full width' : ww + ' px') + '</option>';
    }).join('');

    openModal('Default player options', '' +
      '<p class="hint">Every video inherits these unless it overrides them in its own Edit panel.</p>' +
      '<div class="field"><span>Options</span><div class="opt-grid">' + optBoxes + '</div></div>' +
      '<div class="two">' +
        '<label class="field"><span>Default start (seconds)</span><input type="number" min="0" step="1" id="dstart" value="' + state.defaults.start + '"></label>' +
        '<label class="field"><span>Default width</span><select id="dwidth">' + widthOpts + '</select></label>' +
      '</div>');

    $$('#modal-body [data-dopt]').forEach(function (input) {
      input.addEventListener('change', function () {
        state.defaults[input.getAttribute('data-dopt')] = input.checked;
        persist();
        render();
      });
    });

    $('#dstart').addEventListener('change', function () {
      state.defaults.start = Math.max(0, Math.round(Number(this.value) || 0));
      persist();
      render();
    });

    $('#dwidth').addEventListener('change', function () {
      state.defaults.width = cleanWidth(this.value) || '100%';
      persist();
      render();
    });
  }

  /* ---------------- events ---------------- */

  function bind() {
    $('#add-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var input = $('#add-input');
      var hostChoice = $('#add-host').value;
      var raw = input.value;
      if (!String(raw).trim()) { toast('Paste a URL or a video ID first.', true); return; }
      if (addOne(raw, hostChoice)) {
        input.value = '';
        persist();
        render();
        toast('Added ' + state.videos[state.videos.length - 1].id);
      }
    });

    $('#bulk-toggle').addEventListener('click', function () {
      var wrap = $('#bulk-wrap');
      var open = wrap.hidden;
      wrap.hidden = !open;
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) $('#bulk-input').focus();
    });

    $('#bulk-add').addEventListener('click', function () {
      var lines = $('#bulk-input').value.split(/[\r\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!lines.length) { toast('Nothing to add.', true); return; }

      var hostChoice = $('#add-host').value;
      var added = 0, dupes = 0, bad = 0;

      lines.forEach(function (line) {
        if (addOne(line, hostChoice, true)) { added++; return; }
        var parsed = parseInput(line, hostChoice) || {};
        if (parsed.id && findVideo(parsed.id, parsed.host)) dupes++;
        else bad++;
      });

      $('#bulk-hint').textContent = added + ' added · ' + dupes + ' duplicate · ' + bad + ' unreadable';
      if (added) {
        $('#bulk-input').value = '';
        persist();
        render();
      }
      toast(added ? 'Added ' + added + ' video' + (added === 1 ? '' : 's') : 'Nothing new to add', !added);
    });

    $('#search').addEventListener('input', function () {
      query = this.value.trim().toLowerCase();
      render();
    });

    $$('.filters .seg').forEach(function (seg) {
      seg.addEventListener('click', function () {
        hostFilter = seg.getAttribute('data-filter');
        $$('.filters .seg').forEach(function (s) { s.classList.toggle('is-on', s === seg); });
        render();
      });
    });

    $('#btn-clear').addEventListener('click', function () {
      if (!state.videos.length) { toast('The list is already empty.'); return; }
      if (!window.confirm('Remove all ' + state.videos.length + ' videos from this list?')) return;
      state.videos = [];
      persist();
      render();
      toast('List cleared');
    });

    $('#btn-export').addEventListener('click', exportJson);
    $('#btn-import').addEventListener('click', function () { $('#file-import').click(); });
    $('#file-import').addEventListener('change', function () {
      importJson(this.files && this.files[0]);
      this.value = '';
    });
    $('#btn-defaults').addEventListener('click', openDefaults);

    $('#modal-close').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', function (ev) {
      if (ev.target === this) closeModal();
    });

    $('#modal-body').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-copy]');
      if (!btn) return;
      var kind = btn.getAttribute('data-copy');
      var body = $('#modal-body');
      if (kind === 'url') copyText(body.getAttribute('data-url'), 'Embed URL');
      else if (kind === 'code') copyText(body.getAttribute('data-code'), 'Iframe HTML');
      else if (kind === 'script') copyText(body.getAttribute('data-script'), 'Script HTML');
      else copyText(body.getAttribute('data-page'), 'Page URL');
    });

    /* card delegation */
    $('#grid').addEventListener('click', function (ev) {
      var act = ev.target.closest('[data-act]');
      if (!act) return;

      var card = act.closest('.card');
      if (!card) return;

      var video = findVideo(card.getAttribute('data-id'), card.getAttribute('data-host'));
      if (!video) return;

      var name = act.getAttribute('data-act');

      if (name === 'preview') { previewVideo(video); return; }
      if (name === 'copy') { copyText(iframeCode(video), 'Iframe HTML'); return; }
      if (name === 'copy-script') {
        var sc = scriptCode(video);
        if (!sc) { toast('Script embed is skiv.com only.', true); return; }
        copyText(sc, 'Script HTML');
        return;
      }
      if (name === 'open') { window.open(embedFor(video).page, '_blank', 'noopener,noreferrer'); return; }
      if (name === 'remove') { removeVideo(video); return; }
      if (name === 'up') { moveVideo(video, -1); return; }
      if (name === 'down') { moveVideo(video, 1); return; }

      if (name === 'edit') {
        card.classList.toggle('is-open');
        if (card.classList.contains('is-open')) {
          var first = $('[data-field="title"]', card);
          if (first) first.focus();
        }
        return;
      }

      if (name === 'reset-opts') {
        video.opts = {};
        video.width = '';
        video.start = 0;
        persist();
        render();
        toast('Back to defaults');
        return;
      }
    });

    $('#grid').addEventListener('input', function (ev) {
      var field = ev.target.getAttribute && ev.target.getAttribute('data-field');
      if (!field) return;

      var card = ev.target.closest('.card');
      if (!card) return;

      var video = findVideo(card.getAttribute('data-id'), card.getAttribute('data-host'));
      if (!video) return;

      if (field === 'title') {
        video.title = ev.target.value.slice(0, 200);
        var t = $('.card-title', card);
        if (t) { t.textContent = video.title || video.id; t.setAttribute('title', video.title || video.id); }
        persist();
        return;
      }

      if (field === 'group') {
        video.group = ev.target.value.slice(0, 60);
        persist();
        return;
      }

      if (field === 'start') {
        video.start = Math.max(0, Math.round(Number(ev.target.value) || 0));
        persist();
        refreshSrc(video);
        return;
      }

      if (field === 'aspect') {
        video.aspect = ev.target.value;
        persist();
        refreshMeta(video);
        return;
      }

      if (field === 'width') {
        video.width = cleanWidth(ev.target.value);
        persist();
        refreshMeta(video);
        return;
      }
    });

    $('#grid').addEventListener('change', function (ev) {
      var opt = ev.target.getAttribute && ev.target.getAttribute('data-opt');
      if (!opt) return;

      var card = ev.target.closest('.card');
      if (!card) return;

      var video = findVideo(card.getAttribute('data-id'), card.getAttribute('data-host'));
      if (!video) return;

      video.opts[opt] = ev.target.checked;
      persist();
      refreshSrc(video);
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (!$('#modal').hidden) { closeModal(); return; }
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        return;
      }

      var tag = (ev.target && ev.target.tagName) || '';
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (ev.target && ev.target.isContentEditable);

      if (ev.key === '/' && !typing) {
        ev.preventDefault();
        $('#search').focus();
      }
    });

    bindCollection();
  }

  /* ---------------- diagnostics (headless verification) ---------------- */

  function runDiag() {
    setTimeout(function () {
      var doc = document.documentElement;
      var cards = $$('.card');
      var vw = window.innerWidth;
      var rects = cards.map(function (c) { return c.getBoundingClientRect(); });
      var left = rects.length ? Math.round(Math.min.apply(null, rects.map(function (r) { return r.left; }))) : null;
      var right = rects.length ? Math.round(vw - Math.max.apply(null, rects.map(function (r) { return r.right; }))) : null;

      var out = {
        vp: vw + 'x' + window.innerHeight,
        cw: doc.clientWidth,
        sw: doc.scrollWidth,
        overflow: doc.scrollWidth - doc.clientWidth,
        gutterL: left,
        gutterR: right,
        cards: cards.length,
        shown: $$('.card:not(.is-hidden)').length,
        mode: serverMode ? 'server' : 'client'
      };

      var pre = $('#diag');
      pre.style.cssText = 'position:fixed;left:0;bottom:0;z-index:9999;margin:0;max-width:100vw;' +
        'overflow:hidden;white-space:pre-wrap;word-break:break-all;font:10px/1.4 monospace;' +
        'background:#000;color:#00ff41;padding:4px 6px';
      pre.hidden = false;
      pre.textContent = JSON.stringify(out) + '\nswAfter: ' + document.documentElement.scrollWidth;
    }, 420);
  }

  /* ---------------- collection panel ---------------- */

  function syncCollectionUI() {
    var c = $('#collection');
    if (!c) return;

    var col = state.collection;
    var idEl = $('#coll-id', c);
    if (idEl && document.activeElement !== idEl) idEl.value = col.id;

    ['view', 'size', 'style', 'sort'].forEach(function (k) {
      var el = $('#coll-' + k, c);
      if (el) el.value = col[k];
    });

    var s = $('#coll-search', c); if (s) s.checked = !!col.search;
    var t = $('#coll-toolbar', c); if (t) t.checked = !!col.toolbar;
    var a = $('#coll-autoplay', c); if (a) a.checked = !!col.resultAutoplay;

    var ids = playlistIds();
    var count = $('#coll-playlist-count', c);
    if (count) count.textContent = ids.length + ' skiv video' + (ids.length === 1 ? '' : 's') + ' in the playlist embed';

    var box = $('#coll-preview', c);
    if (!box) return;
    if (idEl && document.activeElement === idEl) return;

    var html = collectionIframe() ||
      '<p class="hint">Add a collection ID to preview the collection here. The live SkivCollection script loads on its own page — use “Open live preview”.</p>';
    if (box.getAttribute('data-key') !== html) {
      box.setAttribute('data-key', html);
      box.innerHTML = html;
    }
  }

  function bindCollection() {
    var c = $('#collection');
    if (!c) return;

    function save() { persist(); render(); }

    var idEl = $('#coll-id', c);
    if (idEl) {
      function syncId() {
        state.collection.id = cleanCollectionId(idEl.value);
        save();
        if (document.activeElement !== idEl) idEl.value = state.collection.id;
      }
      idEl.addEventListener('input', syncId);
      idEl.addEventListener('change', syncId);
    }

    [['coll-view', 'view'], ['coll-size', 'size'], ['coll-style', 'style'], ['coll-sort', 'sort']].forEach(function (pair) {
      var el = $('#' + pair[0], c);
      if (!el) return;
      el.addEventListener('change', function () {
        state.collection[pair[1]] = this.value;
        save();
      });
    });

    [['coll-search', 'search'], ['coll-toolbar', 'toolbar'], ['coll-autoplay', 'resultAutoplay']].forEach(function (pair) {
      var el = $('#' + pair[0], c);
      if (!el) return;
      el.addEventListener('change', function () {
        state.collection[pair[1]] = this.checked;
        save();
      });
    });

    function needId() {
      if (state.collection.id) return true;
      toast('Add a collection ID first.', true);
      return false;
    }

    var bScript = $('#coll-copy-script', c);
    if (bScript) bScript.addEventListener('click', function () {
      if (!needId()) return;
      copyText(collectionScript(), 'Collection script');
    });

    var bIframe = $('#coll-copy-iframe', c);
    if (bIframe) bIframe.addEventListener('click', function () {
      if (!needId()) return;
      copyText(collectionIframe(), 'Collection iframe');
    });

    var bPlay = $('#coll-copy-playlist', c);
    if (bPlay) bPlay.addEventListener('click', function () {
      var code = playlistCode();
      if (!code) { toast('Add a skiv video first.', true); return; }
      copyText(code, 'Playlist snippet');
    });

    var bOpen = $('#coll-open', c);
    if (bOpen) bOpen.addEventListener('click', function () {
      if (!needId()) return;
      var p = new URLSearchParams();
      p.set('scid', state.collection.id);
      p.set('view', state.collection.view);
      p.set('size', state.collection.size);
      p.set('style', state.collection.style);
      p.set('sort', state.collection.sort);
      p.set('search', state.collection.search ? '1' : '0');
      p.set('toolbar', state.collection.toolbar ? '1' : '0');
      p.set('autoplay', state.collection.resultAutoplay ? '1' : '0');
      window.open('collection-preview.html?' + p.toString(), '_blank', 'noopener,noreferrer');
    });
  }

  /* ---------------- boot ---------------- */

  function boot() {
    setModeChip();
    bind();
    render();

    var localRaw = null;
    try { localRaw = localStorage.getItem(LS_KEY); } catch (e) { /* storage blocked */ }

    fetch(API, { headers: { accept: 'application/json' }, cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var type = r.headers.get('content-type') || '';
        if (type.indexOf('application/json') === -1) throw new Error('not json');
        return r.json();
      })
      .then(function (data) {
        serverMode = true;
        state = normalizeState(data);
        setModeChip();
        setSaveChip('videos.json · ' + timeNow(), 'server');
        render();
        if (/[?&]diag=1/.test(location.search)) runDiag();
      })
      .catch(function () {
        serverMode = false;
        var parsed = null;
        if (localRaw) { try { parsed = JSON.parse(localRaw); } catch (e) { parsed = null; } }
        state = normalizeState(parsed);
        setModeChip();
        setSaveChip(parsed ? 'restored · ' + timeNow() : 'ready');
        render();
        if (/[?&]diag=1/.test(location.search)) runDiag();
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
