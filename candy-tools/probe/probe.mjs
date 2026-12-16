// Real layout measurement for candy-gallery at the §18 viewports.
import { createRequire } from 'node:module';
const require = createRequire('/home/ghost/haksterAi/package.json');
const puppeteer = require('puppeteer');

const URL = 'http://127.0.0.1:8090/';
const VIEWPORTS = [
  { name: 'phone-360x640', w: 360, h: 640 },
  { name: 'phone-390x844', w: 390, h: 844 },
  { name: 'phone-414x896', w: 414, h: 896 },
  { name: 'desktop-1440x900', w: 1440, h: 900 },
  { name: 'tv-1920x1080', w: 1920, h: 1080 },
];

const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});

const out = [];
for (const vp of VIEWPORTS) {
  const page = await browser.newPage();
  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 20000 }).catch(() => {});
  await new Promise(r => setTimeout(r, 900));
  const m = await page.evaluate(() => {
    const de = document.documentElement;
    const docW = de.scrollWidth, viewW = de.clientWidth;
    const cards = [...document.querySelectorAll('.card')];
    const boxes = cards.slice(0, 12).map(c => {
      const r = c.getBoundingClientRect();
      return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) };
    });
    const bad = boxes.filter(b => b.l < 0 || b.r > viewW + 0.5);
    const cols = new Set(boxes.map(b => b.l)).size;
    const header = document.querySelector('.bar');
    const gutter = header ? Math.round(header.getBoundingClientRect().left) : null;
    return { docW, viewW, overflow: docW - viewW, cardCount: cards.length, cols, badCards: bad.length, gutter };
  });
  await page.screenshot({ path: `/home/ghost/candy-tools/probe/${vp.name}.png` });
  out.push({ vp: vp.name, ...m });
  await page.close();
}

await browser.close();
console.log(JSON.stringify(out, null, 2));
