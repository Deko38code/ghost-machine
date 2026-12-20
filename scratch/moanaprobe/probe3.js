const puppeteer = require('/home/ghost/haksterAi/node_modules/puppeteer');
const SITE = 'http://10.0.0.210:8081/';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu',
           '--user-data-dir=/home/ghost/scratch/moanaprobe/profile3'],
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 820 });
    await page.goto(SITE, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));

    const dom = await page.evaluate(() => ({
      inputs: [...document.querySelectorAll('input')].map(i => ({ id: i.id, ph: i.placeholder, cls: i.className.slice(0,40) })).slice(0,8),
      searchBtns: [...document.querySelectorAll('[id*=search], [class*=search]')].map(e => e.id || e.className.slice(0,40)).slice(0,10),
      cards: document.querySelectorAll('[class*=card], .poster, [data-id]').length,
    }));
    console.log('inputs:', JSON.stringify(dom.inputs));
    console.log('search nodes:', JSON.stringify(dom.searchBtns));
    console.log('cards:', dom.cards);

    // Use the site's own metadata API to fetch a movie, then open it via the
    // card that carries its id, so the app resolves currentMovieData itself.
    const probe = await page.evaluate(async () => {
      const res = await fetch('/api/movie-identity?imdb=tt0133093');
      const body = await res.text();
      return { status: res.status, body: body.slice(0, 220) };
    });
    console.log('\n/api/movie-identity?imdb=tt0133093 ->', JSON.stringify(probe));
  } finally { await browser.close(); }
  console.log('\nDONE');
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
