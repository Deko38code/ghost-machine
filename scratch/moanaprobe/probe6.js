const puppeteer = require('/home/ghost/haksterAi/node_modules/puppeteer');
const SITE = 'http://10.0.0.210:8081/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu',
           '--user-data-dir=/home/ghost/scratch/moanaprobe/profile6'],
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 820 });
    await page.goto(SITE, { waitUntil: 'networkidle2', timeout: 30000 });
    await sleep(3500);
    await page.click('#search-input');
    await page.type('#search-input', 'The Matrix', { delay: 20 });
    await page.keyboard.press('Enter');
    await sleep(7000);
    await page.evaluate(() => {
      const g = document.querySelector('#search-grid');
      (g.querySelector('[data-id]') || g.children[0]).click();
    });
    await sleep(10000);

    const tabs = await page.evaluate(() =>
      [...document.querySelectorAll('[data-source]')].map(e => ({
        src: e.getAttribute('data-source'),
        txt: (e.innerText||'').trim().slice(0,24),
        vis: e.offsetParent !== null,
      })));
    log('TABS>>', JSON.stringify(tabs));

    const moana = tabs.find(t => /moana/i.test(t.src));
    if (!moana) { log('NO MOANATV TAB'); }
    else {
      await page.evaluate(() => {
        const el = [...document.querySelectorAll('[data-source]')].find(e => /moana/i.test(e.getAttribute('data-source')));
        if (el) el.click();
      });
      log('clicked moanatv tab');
      await sleep(15000);
      const st = await page.evaluate(() => {
        const vids = [...document.querySelectorAll('video')].map(v => ({
          src: (v.currentSrc||v.src||'').slice(0,100), rs: v.readyState,
          dur: isFinite(v.duration)?Math.round(v.duration):null, t: Math.round(v.currentTime||0),
        })).filter(v => v.src);
        const iframes = [...document.querySelectorAll('iframe')].map(f=>f.src).filter(Boolean).slice(0,5);
        const active = [...document.querySelectorAll('[data-source]')].filter(e=>/active|selected|on/i.test(String(e.className))).map(e=>e.getAttribute('data-source'));
        return { vids, iframes, active };
      });
      log('AFTER MOANATV>>', JSON.stringify(st, null, 1));
    }
  } finally { await browser.close(); }
  log('DONE');
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
