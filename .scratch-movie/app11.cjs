// Who navigates? CDP initiator stack + SW registration/update telemetry on a warm profile.
const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const fs = require('fs');

const PROF = '/home/ghost/.scratch-movie/prof';
const MID = process.argv[2] || 'tt39664733';

(async () => {
  fs.mkdirSync(PROF, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    userDataDir: PROF,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
           '--mute-audio', '--window-size=1280,800'],
    defaultViewport: { width: 1280, height: 800 },
  });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');

  const cdp = await page.target().createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Page.enable');

  const t0 = Date.now();
  cdp.on('Network.requestWillBeSent', e => {
    if (e.type !== 'Document') return;
    const ini = e.initiator || {};
    const st = ini.stack && ini.stack.callFrames || [];
    const frames = st.slice(0, 6).map(f =>
      `${f.functionName || '(anon)'}@${(f.url || '').replace('https://flixchill.link', '').slice(0, 40)}:${f.lineNumber + 1}`
    ).join(' < ');
    console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] DOCNAV ${e.request.url.slice(0, 90)}`);
    console.log(`          type=${ini.type || '?'} ${frames || '(no stack)'}`);
  });
  cdp.on('Page.frameNavigated', e => {
    if (!e.frame.parentId) console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] MAINFRAME ${e.frame.url.slice(0, 90)}`);
  });

  // Instrument the SW block from inside the document: record every cvSwPending assignment,
  // every registration/updatefound/statechange, and every reload call with its stack.
  await page.evaluateOnNewDocument(() => {
    window.__log = [];
    const rec = (o) => { try { window.__log.push(Object.assign({ t: Date.now() }, o)); } catch (_) {} };
    window.__rec = rec;
    try {
      const origReload = Location.prototype.reload;
      Location.prototype.reload = function () {
        rec({ ev: 'reload', stack: (new Error().stack || '').split('\n').slice(1, 7).join(' | ') });
        return origReload.apply(this, arguments);
      };
    } catch (_) {}
    try {
      const origAssign = Object.getOwnPropertyDescriptor(Location.prototype, 'href');
      if (origAssign && origAssign.set && origAssign.configurable) {
        Object.defineProperty(Location.prototype, 'href', {
          configurable: true, get: origAssign.get,
          set(v) { rec({ ev: 'location.href=', v: String(v).slice(0, 80), stack: (new Error().stack || '').split('\n').slice(1, 6).join(' | ') }); origAssign.set.call(this, v); },
        });
      }
    } catch (_) {}
    try {
      const origPush = History.prototype.pushState, origReplace = History.prototype.replaceState;
      History.prototype.pushState = function (s, t, u) { rec({ ev: 'pushState', u: String(u || '').slice(0, 80) }); return origPush.apply(this, arguments); };
      History.prototype.replaceState = function (s, t, u) { rec({ ev: 'replaceState', u: String(u || '').slice(0, 80) }); return origReplace.apply(this, arguments); };
    } catch (_) {}
    try {
      navigator.serviceWorker && navigator.serviceWorker.addEventListener('controllerchange', () => rec({ ev: 'controllerchange', ctrlNow: !!navigator.serviceWorker.controller }));
      navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', m => rec({ ev: 'sw message', d: String(m && m.data && (m.data.type || m.data)) .slice(0, 60) }));
    } catch (_) {}
    // Wrap the global cvSwApply once it exists, so we see who invokes it.
    let iv = setInterval(() => {
      if (typeof window.cvSwApplyUpdate === 'function') {
        const orig = window.cvSwApplyUpdate;
        window.cvSwApplyUpdate = function () { rec({ ev: 'cvSwApply CALLED', stack: (new Error().stack || '').split('\n').slice(1, 7).join(' | ') }); return orig.apply(this, arguments); };
        clearInterval(iv);
      }
    }, 5);
    setTimeout(() => clearInterval(iv), 8000);
    // Snapshot registration state every second for the first 8 s.
    let n = 0;
    const iv2 = setInterval(async () => {
      n++;
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) { rec({ ev: 'reg', n, none: true }); return; }
        rec({ ev: 'reg', n, active: reg.active && reg.active.state, installing: reg.installing && reg.installing.state, waiting: reg.waiting && reg.waiting.state, ctrl: !!navigator.serviceWorker.controller, script: (reg.active && reg.active.scriptURL || '').slice(-10) });
      } catch (e) { rec({ ev: 'reg err', n, e: String(e).slice(0, 50) }); }
      if (n >= 9) clearInterval(iv2);
    }, 1000);
  });

  page.on('framenavigated', f => { if (!f.parentFrame()) console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] NAV ${f.url().slice(0, 90)}`); });
  page.on('pageerror', e => console.log(`  PAGEERR [${((Date.now() - t0) / 1000).toFixed(1)}s]`, String(e).slice(0, 160)));

  const url = `https://flixchill.link/?cvMovieId=${MID}&cvType=movie`;
  console.log('GOTO', url);
  try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); }
  catch (e) { console.log('goto err:', String(e).slice(0, 120)); }

  for (let i = 0; i < 18; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const s = await page.evaluate(() => ({ log: window.__log || [], ctrl: navigator.serviceWorker ? !!navigator.serviceWorker.controller : null, modal: (document.querySelector('#modal-overlay') || {}).style ? getComputedStyle(document.querySelector('#modal-overlay')).display : 'MISS', tt: Date.now() })).catch(e => ({ err: String(e).slice(0, 60) }));
    if (s.err) { console.log(`[${i + 1}s] ctx lost: ${s.err}`); continue; }
    if (s.log.length) { for (const l of s.log) console.log(`[${i + 1}s] LOG ${JSON.stringify(l).slice(0, 400)}`); await page.evaluate(() => { window.__log.length = 0; }).catch(() => {}); }
    if (i === 17) console.log(`[${i + 1}s] modal=${s.modal} ctrl=${s.ctrl}`);
  }
  await browser.close();
})();
