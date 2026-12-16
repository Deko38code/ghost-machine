// Force the "manifest parses, segments die" case: allow the first two hls-proxy
// requests (master + variant), abort every later one. Expect the player to give up
// on that source within ~8 s and hop, instead of sitting on a black screen.
const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
(async () => {
  const browser = await puppeteer.launch({
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  let hlsReq = 0, aborted = 0;
  const toasts = [], warns = [];
  await page.setRequestInterception(true);
  page.on('request', r => {
    const u = r.url();
    if (u.includes('/api/hls-proxy')) {
      hlsReq++;
      if (hlsReq > 2) { aborted++; return r.abort('failed').catch(() => {}); }
    }
    r.continue().catch(() => {});
  });
  page.on('console', m => {
    const t = m.text();
    if (/segment|failing over|Source unavailable|no playable/i.test(t)) warns.push(t.slice(0, 160));
  });
  await page.goto('https://flixchill.link/', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await new Promise(r => setTimeout(r, 6000));
  await page.evaluate(() => {
    const b = document.querySelector('.movie-card[data-id]:not(.skeleton) .btn-play');
    b && b.click();
  });
  const t0 = Date.now();
  let last = '';
  while (Date.now() - t0 < 40000) {
    const s = await page.evaluate(() => {
      const t = document.querySelector('#toast-container, .toast-container');
      const v = [...document.querySelectorAll('video')].sort((a, b) => b.readyState - a.readyState)[0];
      return {
        skull: (document.querySelector('#player-spinner') || {}).className || null,
        spinText: (document.querySelector('#player-spinner .spinner-text') || {}).textContent || null,
        toast: t ? (t.textContent || '').trim().slice(0, 120) : null,
        rs: v ? v.readyState : null, ct: v ? +v.currentTime.toFixed(1) : null,
        paused: v ? v.paused : null,
        ext: document.body.classList.contains('external-player-active'),
        iframe: !!document.querySelector('#player-overlay iframe'),
      };
    });
    const k = JSON.stringify(s);
    if (k !== last) { console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', k); last = k; }
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log('hls-proxy requests:', hlsReq, 'aborted:', aborted);
  console.log('warns:', warns.slice(0, 8).join(' | '));
  await page.screenshot({ path: '/home/ghost/probes/shot-nofrag.png' });
  await browser.close();
})().catch(e => { console.error('PROBE FAILED:', e.message); process.exit(1); });
