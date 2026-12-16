// What is actually on screen after a movie starts? Measures the overlay stack,
// what element hit-tests at the video's centre, and writes a screenshot.
const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const URL = process.argv[2] || 'https://flixchill.link/';
const OUT = process.argv[3] || '/home/ghost/probes/shot-playing.png';
const WAIT = Number(process.argv[4] || 45);

(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--window-size=1280,800'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const logs = [];
  page.on('console', m => logs.push(`[${m.type()}] ${m.text()}`.slice(0, 300)));
  page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`.slice(0, 300)));

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await new Promise(r => setTimeout(r, 6000));

  // click the first real card's play button
  const clicked = await page.evaluate(() => {
    const b = document.querySelector('.movie-card[data-id]:not(.skeleton) .btn-play')
      || document.querySelector('[data-id]:not(.skeleton) .btn-play')
      || document.querySelector('.btn-play');
    if (!b) return null;
    b.click();
    return (b.closest('[data-id]') || {}).dataset ? b.closest('[data-id]').dataset.id : 'clicked';
  });
  console.log('clicked:', clicked);

  // wait for a video to reach readyState>=2
  const deadline = Date.now() + WAIT * 1000;
  let snap = null;
  while (Date.now() < deadline) {
    snap = await page.evaluate(() => {
      const vs = [...document.querySelectorAll('video')];
      const v = vs.sort((a, b) => b.readyState - a.readyState)[0];
      if (!v) return { none: true };
      return {
        rs: v.readyState, ct: +v.currentTime.toFixed(2), w: v.videoWidth, h: v.videoHeight,
        paused: v.paused, err: v.error ? v.error.code : null,
        buffered: v.buffered.length ? +(v.buffered.end(0) - v.buffered.start(0)).toFixed(1) : 0,
      };
    });
    if (snap && snap.rs >= 3 && snap.ct > 0.5) break;
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log('video:', JSON.stringify(snap));

  await new Promise(r => setTimeout(r, 3000));

  const stack = await page.evaluate(() => {
    const out = {};
    const sp = document.querySelector('#player-spinner');
    const vid = [...document.querySelectorAll('video')].sort((a, b) => b.readyState - a.readyState)[0];
    const info = (el) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        cls: el.className && el.className.toString().slice(0, 120),
        display: cs.display, opacity: cs.opacity, visibility: cs.visibility,
        zIndex: cs.zIndex, position: cs.position,
        rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
        inlineDisplay: el.style.display, inlineOpacity: el.style.opacity,
      };
    };
    out.spinner = info(sp);
    out.video = info(vid);
    out.bodyClass = document.body.className;

    // what is actually painted at the centre of the video?
    if (vid) {
      const r = vid.getBoundingClientRect();
      const x = Math.round(r.x + r.width / 2), y = Math.round(r.y + r.height / 2);
      const top = document.elementFromPoint(x, y);
      out.hitTest = top ? {
        tag: top.tagName, id: top.id, cls: (top.className || '').toString().slice(0, 120),
        isVideo: top === vid, isInsideVideo: vid.contains(top),
      } : null;
      // walk up from the video to list anything painted above it in the same stacking context
      const z = (el) => parseInt(getComputedStyle(el).zIndex, 10);
      out.videoZ = z(vid), out.spinnerZ = sp ? z(sp) : null;
      out.overlays = [...document.querySelectorAll('.spinner-overlay,.player-overlay,.ad-overlay,[class*=skull]')]
        .map(el => {
          const cs = getComputedStyle(el);
          const rr = el.getBoundingClientRect();
          return {
            id: el.id, cls: (el.className || '').toString().slice(0, 100),
            display: cs.display, opacity: cs.opacity, z: cs.zIndex,
            coversVideoCentre: (() => {
              const cx = x, cy = y;
              return cx >= rr.x && cx <= rr.x + rr.width && cy >= rr.y && cy <= rr.y + rr.height && rr.width > 100;
            })(),
          };
        }).filter(o => o.display !== 'none' && o.opacity !== '0' && o.coversVideoCentre);
    }
    return out;
  });
  console.log('stack:', JSON.stringify(stack, null, 2));

  await page.screenshot({ path: OUT });
  console.log('screenshot:', OUT);
  console.log('--- console tail ---');
  console.log(logs.slice(-25).join('\n'));

  await browser.close();
})().catch(e => { console.error('PROBE FAILED:', e.message); process.exit(1); });
