// Fresh-profile SW lifecycle test: does the page reload itself on a cold visit?
const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const fs = require('fs');
const os = require('os');
const path = require('path');

(async () => {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cvf-'));
  console.log('profile:', prof);
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    userDataDir: prof,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
           '--mute-audio', '--window-size=1280,800'],
    defaultViewport: { width: 1280, height: 800 },
  });
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');

  let navs = 0, lost = false;
  page.on('framenavigated', f => {
    if (!f.parentFrame()) { navs++; console.log(`NAV#${navs}`, f.url().slice(0, 110)); }
  });
  page.on('console', m => {
    const t = m.text();
    if (/serviceWorker|SW|CineVault|WATCHERS/i.test(t)) console.log('  console:', t.slice(0, 140));
  });
  page.on('pageerror', e => console.log('  PAGEERR:', String(e).slice(0, 160)));

  await page.evaluateOnNewDocument(() => {
    window.__swLog = [];
    try {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.__swLog.push({ ev: 'controllerchange', had: window.__hadCtrlAtEval, t: Date.now() });
      });
    } catch (_) {}
    const iv = setInterval(() => {
      if (navigator.serviceWorker) { window.__hadCtrlAtEval = !!navigator.serviceWorker.controller; clearInterval(iv); }
    }, 0);
    setTimeout(() => { try { window.__hadCtrlAtEval = !!navigator.serviceWorker.controller; } catch (_) {} }, 0);
    // record every cvSwReload call site
    const origReload = Location.prototype.reload;
    Location.prototype.reload = function () {
      window.__swLog.push({ ev: 'reload', stack: (new Error().stack || '').split('\n').slice(1, 6).join(' | '), t: Date.now() });
      return origReload.apply(this, arguments);
    };
  });

  const url = process.argv[2] || 'https://flixchill.link/';
  console.log('GOTO', url);
  try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); }
  catch (e) { console.log('goto err:', String(e).slice(0, 120)); }

  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const s = await page.evaluate(() => {
      const q = id => { const e = document.querySelector(id); return e ? getComputedStyle(e).display : 'MISSING'; };
      return {
        swLog: (window.__swLog || []).length ? window.__swLog : null,
        ctrl: navigator.serviceWorker ? !!navigator.serviceWorker.controller : null,
        modal: q('#modal-overlay'), player: q('#player-overlay'),
        frames: [...document.querySelectorAll('iframe')].map(f => (f.src || '').slice(0, 60)).filter(Boolean).slice(0, 4),
        vids: [...document.querySelectorAll('video')].map(v => ({ rs: v.readyState, t: +v.currentTime.toFixed(1), p: v.paused })),
      };
    }).catch(e => ({ err: String(e).slice(0, 80) }));
    console.log(`t=${i + 1}s`, JSON.stringify(s));
    if (s.err && /context|destroy/i.test(s.err)) { lost = true; }
  }
  console.log('navs:', navs, 'lost:', lost);
  await browser.close();
  fs.rmSync(prof, { recursive: true, force: true });
})();
