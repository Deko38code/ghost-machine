/*
 * Collection preview — drives SkivCollection from embed-search.min.js.
 *
 * Reads its settings from the query string, which muse-harness opens from the
 * "Open live preview" button:
 *
 *   ?scid=<collection id>&view=grid|tiles|list&size=small|medium|large
 *   &style=tiny|small|large|detailed&sort=<field or -field>
 *   &search=0|1&toolbar=0|1&autoplay=0|1
 *
 * Nothing here is a second source of truth: the harness owns the stored
 * options, this page only renders one collection with them so the operator can
 * see it before pasting a snippet anywhere.
 */
(function () {
  'use strict';

  var VIEWS = ['grid', 'tiles', 'list'];
  var SIZES = ['small', 'medium', 'large'];
  var STYLES = ['tiny', 'small', 'large', 'detailed'];
  var SORT_RE = /^-?[A-Za-z0-9_.:-]{1,40}$/;
  var SCID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,63}$/;

  var errBox = document.getElementById('err');

  function fail(msg) {
    if (!errBox) return;
    errBox.textContent = msg;
    errBox.className = 'err on';
  }

  function q() {
    var out = {};
    var raw = window.location.search.replace(/^\?/, '');
    if (!raw) return out;
    raw.split('&').forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf('=');
      var k = i < 0 ? pair : pair.slice(0, i);
      var v = i < 0 ? '' : pair.slice(i + 1);
      try {
        out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch (e) {
        /* a malformed escape is ignored rather than thrown */
      }
    });
    return out;
  }

  function pick(raw, allowed, fallback) {
    return allowed.indexOf(raw) >= 0 ? raw : fallback;
  }

  function flag(raw, fallback) {
    if (raw === '1' || raw === 'true') return true;
    if (raw === '0' || raw === 'false') return false;
    return fallback;
  }

  function buildOptions(p) {
    var scid = typeof p.scid === 'string' ? p.scid.trim() : '';
    if (!SCID_RE.test(scid)) {
      fail(
        'This page needs a valid collection id.\n\n' +
        'Got: ' + (scid ? JSON.stringify(scid.slice(0, 64)) : '(none)') + '\n' +
        'Open it from the harness with "Open live preview", or add ?scid=YOUR_COLLECTION_ID.'
      );
      return null;
    }

    var opts = {
      collection: scid,
      containerResults: 'skiv-results',
      containerPlayer: 'skiv-player',
      view: pick(p.view, VIEWS, 'grid'),
      size: pick(p.size, SIZES, 'medium'),
      style: pick(p.style, STYLES, 'small'),
      search: flag(p.search, true),
      toolbar: flag(p.toolbar, true)
    };

    if (typeof p.sort === 'string' && SORT_RE.test(p.sort)) opts.sort = p.sort;
    if (flag(p.autoplay, false)) opts.autoplay = true;

    opts.containerInput = 'skiv-search';
    return opts;
  }

  function init() {
    var opts = buildOptions(q());
    if (!opts) return;

    if (typeof window.SkivCollection !== 'function') {
      fail(
        'embed-search.min.js did not define SkivCollection.\n\n' +
        'The script may be blocked by this page\'s CSP or unreachable from this network. ' +
        'Reload to try again; the collection iframe snippet does not need this page.'
      );
      return;
    }

    try {
      window.__skivCollection = new window.SkivCollection(opts);
    } catch (e) {
      fail('SkivCollection could not start: ' + (e && e.message ? e.message : String(e)));
      return;
    }

    if (window.__skivCollection && typeof window.__skivCollection.on === 'function') {
      window.__skivCollection.on('error', function (e) {
        fail('SkivCollection reported an error: ' + (e && e.message ? e.message : String(e)));
      });
    }
  }

  /* embed-search.min.js is a plain script tag above this file, so it has
   * already run by the time we get here. The poll is only for the case where
   * the browser deferred it or a slow connection delivered it late. */
  var tries = 0;
  function waitForLib() {
    if (typeof window.SkivCollection === 'function') { init(); return; }
    tries += 1;
    if (tries > 100) { init(); return; }
    window.setTimeout(waitForLib, 100);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', waitForLib);
  } else {
    waitForLib();
  }
})();
