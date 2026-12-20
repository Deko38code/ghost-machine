// Warm-profile deep-link test: with the SW already current, does the player work?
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
  let navs = 0;
  page.on('framenavigated', f => { if (!f.parentFrame()) { navs++; console.log(`NAV#${navs}`, f.url().slice(0, 110)); } });
  page.on('response', async r => {
    const u = r.url();
    if (/\/api\/(stream|source-probe)/.test(u)) {
      try { const j = await r.json(); console.log('API', u.replace('https://flixchill.link', '').slice(0, 60), JSON.stringify(j).slice(0, 220)); } catch (_) {}
    }
  });
  page.on('pageerror', e => console.log('  PAGEERR:', String(e).slice(0, 140)));

  const url = `https://flixchill.link/?cvMovieId=${MID}&cvType=movie`;
  console.log('GOTO', url);
  try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); }
  catch (e) { console.log('goto err:', String(e).slice(0, 120)); }

  for (let i = 0; i < 22; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const s = await page.evaluate(() => {
      const d = id => { const e = document.querySelector(id); return e ? getComputedStyle(e).display : 'MISS'; };
      return {
        modal: d('#modal-overlay'), player: d('#player-overlay'),
        title: (document.querySelector('#modal-title') || {}).textContent || '',
        iframes: [...document.querySelectorAll('iframe')].map(f => ({ src: (f.src || '').slice(0, 70), w: f.clientWidth, h: f.clientHeight })),
        vids: [...document.querySelectorAll('video')].map(v => ({ rs: v.readyState, t: +v.currentTime.toFixed(1), p: v.paused })),
        err: (document.querySelector('#player-error') || {}).textContent || '',
      };
    }).catch(e => ({ err: 'CONTEXT:' + String(e).slice(0, 60) }));
    console.log(`t=${i + 1}s`, JSON.stringify(s).slice(0, 460));
  }
  console.log('navs:', navs);
  await page.screenshot({ path: '/home/ghost/.scratch-movie/p_warm.png' });
  await browser.close();
})();
