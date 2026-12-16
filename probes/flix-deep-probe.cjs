// Watch the whole play attempt: pick movie, record every /api/* response,
// every CineVault console line, and the video state over time.
const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const URL = process.argv[2] || 'https://flixchill.link/';
const TRY = Number(process.argv[3] || 0);      // which card index to click
const SECS = Number(process.argv[4] || 40);

(async () => {
  const browser = await puppeteer.launch({
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const api = [], cv = [];
  page.on('response', r => {
    const u = r.url();
    if (u.includes('/api/')) api.push(`${r.status()} ${u.replace('https://flixchill.link', '').slice(0, 160)}`);
  });
  page.on('requestfailed', r => {
    const u = r.url();
    if (u.includes('/api/')) api.push(`FAIL ${r.failure() && r.failure().errorText} ${u.replace('https://flixchill.link', '').slice(0, 140)}`);
  });
  page.on('console', m => {
    const t = m.text();
    if (/CineVault|hls|HLS|source|Source|portal|VidNest|vidsrc|stream/i.test(t)) cv.push(`[${m.type()}] ${t.slice(0, 240)}`);
  });

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await new Promise(r => setTimeout(r, 6000));

  const info = await page.evaluate((idx) => {
    const cards = [...document.querySelectorAll('.movie-card[data-id]:not(.skeleton)')].filter(c => c.querySelector('.btn-play'));
    const c = cards[idx] || cards[0];
    if (!c) return null;
    const title = (c.querySelector('.card-title, .movie-title, h3') || {}).textContent || '';
    c.querySelector('.btn-play').click();
    return { id: c.dataset.id, title: title.trim().slice(0, 60), total: cards.length };
  }, TRY);
  console.log('picked:', JSON.stringify(info));

  const t0 = Date.now();
  let last = '';
  while (Date.now() - t0 < SECS * 1000) {
    const s = await page.evaluate(() => {
      const v = [...document.querySelectorAll('video')].sort((a, b) => b.readyState - a.readyState)[0];
      if (!v) return { v: 'none' };
      return {
        rs: v.readyState, ct: +v.currentTime.toFixed(2), w: v.videoWidth, h: v.videoHeight,
        paused: v.paused, err: v.error ? v.error.code + ':' + (v.error.message || '') : null,
        buf: v.buffered.length ? +(v.buffered.end(0) - v.buffered.start(0)).toFixed(1) : 0,
        skull: (document.querySelector('#player-spinner') || {}).className || null,
        ovl: (document.querySelector('#player-overlay') || {}).className || null,
        body: document.body.className,
        src: (v.currentSrc || '').replace(location.origin, '').slice(0, 90),
      };
    });
    const key = JSON.stringify(s);
    if (key !== last) { console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', key); last = key; }
    await new Promise(r => setTimeout(r, 1000));
  }

  console.log('--- api ---'); console.log(api.slice(-45).join('\n'));
  console.log('--- cv console ---'); console.log(cv.slice(-30).join('\n'));
  await page.screenshot({ path: '/home/ghost/probes/shot-deep.png' });
  await browser.close();
})().catch(e => { console.error('PROBE FAILED:', e.message); process.exit(1); });
