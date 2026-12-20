const puppeteer = require('/home/ghost/haksterAi/node_modules/puppeteer');
const SITE = 'http://10.0.0.210:8081/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu',
           '--user-data-dir=/home/ghost/scratch/moanaprobe/profile5'],
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 820 });
    await page.goto(SITE, { waitUntil: 'networkidle2', timeout: 30000 });
    await sleep(3500);

    await page.click('#search-input');
    await page.type('#search-input', 'The Matrix', { delay: 25 });
    await page.keyboard.press('Enter');
    await sleep(7000);

    const results = await page.evaluate(() => {
      const grid = document.querySelector('#search-grid');
      if (!grid) return { none: true };
      const kids = [...grid.children].slice(0, 5).map(e => ({
        tag: e.tagName, id: e.getAttribute('data-id'), cls: String(e.className).slice(0,40),
        txt: (e.innerText||'').replace(/\s+/g,' ').trim().slice(0,40),
      }));
      return { childCount: grid.children.length, kids };
    });
    log('SEARCH>>', JSON.stringify(results));

    const clicked = await page.evaluate(() => {
      const grid = document.querySelector('#search-grid');
      if (!grid || !grid.children.length) return { ok: false };
      const el = grid.children[0];
      const t = el.querySelector('[data-id]') || el;
      t.click();
      return { ok: true, id: t.getAttribute('data-id'), txt: (el.innerText||'').slice(0,40) };
    });
    log('CLICK>>', JSON.stringify(clicked));
    await sleep(5000);

    const state = await page.evaluate(() => {
      const ov = document.querySelector('#player-overlay');
      const modal = document.querySelector('#modal-overlay, .modal-overlay');
      return {
        modalOpen: modal ? modal.classList.contains('open') : false,
        playerOpen: ov ? (ov.classList.contains('open') || getComputedStyle(ov).display !== 'none') : false,
        playerTitle: (document.querySelector('#player-title-text')||{}).innerText || '',
        buttons: [...document.querySelectorAll('button')].map(b=>b.id).filter(Boolean).filter(id=>/play|modal|watch/i.test(id)).slice(0,12),
      };
    });
    log('STATE>>', JSON.stringify(state));

    // find and click a play/watch button
    const played = await page.evaluate(() => {
      const cand = [...document.querySelectorAll('button, [role=button], a')]
        .find(b => /play|watch now|watch/i.test((b.innerText||'').trim()) && b.offsetParent !== null);
      if (!cand) return { ok: false, seen: [...document.querySelectorAll('button')].map(b=>(b.innerText||'').trim()).filter(Boolean).slice(0,15) };
      cand.click();
      return { ok: true, label: (cand.innerText||'').trim().slice(0,30) };
    });
    log('PLAYBTN>>', JSON.stringify(played));
    await sleep(12000);

    const pl = await page.evaluate(() => {
      const vids = [...document.querySelectorAll('video')].map(v => ({
        src: (v.currentSrc||v.src||'').slice(0,90), rs: v.readyState,
        dur: isFinite(v.duration)?Math.round(v.duration):null, t: Math.round(v.currentTime||0),
      }));
      const iframes = [...document.querySelectorAll('iframe')].map(f=>(f.src||'').slice(0,90)).filter(Boolean);
      const srcLabel = (document.querySelector('[class*=server], [id*=server]')||{}).innerText || '';
      return { vids, iframes, srcLabel: String(srcLabel).replace(/\s+/g,' ').slice(0,120) };
    });
    log('PLAYER>>', JSON.stringify(pl, null, 1));
  } finally { await browser.close(); }
  log('DONE');
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
