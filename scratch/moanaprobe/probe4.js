const puppeteer = require('/home/ghost/haksterAi/node_modules/puppeteer');
const SITE = 'http://10.0.0.210:8081/';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu',
           '--user-data-dir=/home/ghost/scratch/moanaprobe/profile4'],
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 820 });
    await page.goto(SITE, { waitUntil: 'networkidle2', timeout: 30000 });
    await sleep(3500);

    // search
    await page.click('#search-input');
    await page.type('#search-input', 'The Matrix', { delay: 30 });
    await page.keyboard.press('Enter');
    await sleep(6000);

    const results = await page.evaluate(() => {
      const grid = document.querySelector('#search-grid') || document.body;
      const items = [...grid.querySelectorAll('[data-id], .card, .poster, [class*=result]')].slice(0, 6)
        .map(e => ({ tag: e.tagName, id: e.getAttribute('data-id'), cls: (e.className||'').toString().slice(0,50), txt: (e.innerText||'').replace(/\s+/g,' ').trim().slice(0,40) }));
      return { count: items.length, items };
    });
    console.log('search results:', JSON.stringify(results, null, 1).slice(0, 1200));

    // click first result
    const clicked = await page.evaluate(() => {
      const grid = document.querySelector('#search-grid');
      const first = grid && (grid.querySelector('[data-id]') || grid.querySelector('.card') || grid.querySelector('.poster') || grid.firstElementChild);
      if (!first) return { ok: false };
      const target = first.closest('[data-id]') || first;
      target.click();
      return { ok: true, id: target.getAttribute('data-id'), cls: (target.className||'').toString().slice(0,50) };
    });
    console.log('clicked:', JSON.stringify(clicked));
    await sleep(4000);

    const modal = await page.evaluate(() => {
      const m = document.querySelector('#modal-overlay, .modal-overlay, #modal');
      const open = m ? m.classList.contains('open') : false;
      const btns = [...document.querySelectorAll('button, [role=button], .modal-btn, [id*=play]')]
        .map(b => ({ id: b.id, txt: (b.innerText||'').replace(/\s+/g,' ').trim().slice(0,30) }))
        .filter(b => b.txt || b.id).slice(0, 25);
      return { open, title: (document.querySelector('#modal-title, .modal-title')||{}).innerText || '', btns };
    });
    console.log('modal:', JSON.stringify(modal, null, 1).slice(0, 1500));
  } finally { await browser.close(); }
  console.log('\nDONE');
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
