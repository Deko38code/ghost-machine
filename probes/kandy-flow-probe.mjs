// kandyAI viewport + flow probe (read-only; own dir; drives the real gate)
import puppeteer from '/home/ghost/cine-vault-live/node_modules/puppeteer/lib/puppeteer/puppeteer.js';

const URL = process.env.KANDY_URL || 'http://127.0.0.1:8090/';
const VIEWPORTS = [
  { name: 'phone-360x640', w: 360, h: 640, mobile: true },
  { name: 'phone-390x844', w: 390, h: 844, mobile: true },
  { name: 'phone-414x896', w: 414, h: 896, mobile: true },
  { name: 'desktop-1440x900', w: 1440, h: 900, mobile: false },
  { name: 'tv-1920x1080', w: 1920, h: 1080, mobile: false }
];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage']
});

let fails = 0;
const ok = (cond, label, extra = '') => {
  console.log(`${cond ? '✓' : '✗'} ${label}${extra ? ' — ' + extra : ''}`);
  if (!cond) fails++;
};

for (const vp of VIEWPORTS) {
  const page = await browser.newPage();
  await page.setViewport({ width: vp.w, height: vp.h, isMobile: vp.mobile, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 120)));

  // 1) fresh device: age gate must show and fit
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#gate:not([hidden])', { timeout: 8000 });
  const gateBox = await page.$eval('.gate-card', (e) => {
    const r = e.getBoundingClientRect();
    return { l: r.left, r: r.right, b: r.bottom, h: window.innerHeight };
  });
  ok(true, `[${vp.name}] age gate visible`);
  ok(gateBox.l >= 0 && gateBox.r <= vp.w, `[${vp.name}] gate card inside width`, `left=${gateBox.l.toFixed(0)} right=${gateBox.r.toFixed(0)}`);

  // 2) pass the gate exactly as a visitor does
  await page.click('#gate18');
  await page.click('#gate-enter');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#gate')).display === 'none', { timeout: 8000 });
  await page.waitForFunction(() => document.querySelectorAll('.card').length >= 12, { timeout: 10000 });
  ok(true, `[${vp.name}] gate passed, catalogue loaded`);

  const metrics = await page.evaluate(() => {
    const de = document.documentElement;
    return {
      overflowX: Math.max(de.scrollWidth, document.body.scrollWidth) - window.innerWidth,
      cards: document.querySelectorAll('.card').length,
      cardsRight: document.querySelector('#cards').getBoundingClientRect().right,
      vw: window.innerWidth
    };
  });
  ok(metrics.cards >= 12, `[${vp.name}] 12 companions render`, `${metrics.cards} cards`);
  ok(metrics.overflowX <= 0, `[${vp.name}] no horizontal overflow`, `overflowX=${metrics.overflowX}px`);
  ok(metrics.cardsRight <= metrics.vw, `[${vp.name}] grid inside viewport`, `right=${metrics.cardsRight.toFixed(0)} vw=${metrics.vw}`);

  // 3) profile then chat
  await page.click('.card');
  await page.waitForSelector('#profile:not(.hidden)', { timeout: 6000 });
  ok(true, `[${vp.name}] profile opens`);

  await page.click('#p-start');
  await page.waitForSelector('#chat:not(.hidden)', { timeout: 6000 });
  const composer = await page.$eval('.composer', (e) => {
    const r = e.getBoundingClientRect();
    return { b: r.bottom, r: r.right, vh: window.innerHeight, vw: window.innerWidth };
  });
  ok(composer.b <= composer.vh + 1, `[${vp.name}] composer inside viewport`, `bottom=${composer.b.toFixed(0)} vh=${composer.vh}`);
  ok(composer.r <= composer.vw + 1, `[${vp.name}] composer fits width`);

  const tap = await page.$eval('#send', (e) => e.getBoundingClientRect().width);
  ok(tap >= 40, `[${vp.name}] send target usable`, `${tap.toFixed(0)}px`);

  ok(errors.length === 0, `[${vp.name}] no JS errors`, errors.join(' | '));
  await page.close();
}

await browser.close();
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAIL`);
process.exit(fails === 0 ? 0 : 1);
