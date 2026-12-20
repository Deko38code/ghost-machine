const puppeteer = require('/home/ghost/haksterAi/node_modules/puppeteer');
const SITE = 'http://10.0.0.210:8081/';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu',
           '--user-data-dir=/home/ghost/scratch/moanaprobe/profile2'],
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 820 });
    page.on('pageerror', e => console.log('PAGEERROR:', e.message.slice(0,120)));
    await page.goto(SITE, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));

    const r = await page.evaluate(() => {
      const out = { hasSrc: typeof STREAM_SOURCES !== 'undefined', rows: [] };
      if (!out.hasSrc) return out;
      const cases = [
        ['movie tmdb 603',   () => STREAM_SOURCES.moanatv.movie({ tmdbId: '603' })],
        ['movie tmdb 496243',() => STREAM_SOURCES.moanatv.movie({ tmdbId: '496243' })],
        ['tv 1399 s1e1',     () => STREAM_SOURCES.moanatv.tv({ tmdbId: '1399' }, 1, 1)],
        ['movie NO tmdb id', () => STREAM_SOURCES.moanatv.movie({ imdbId: 'tt0133093' })],
      ];
      for (const [label, fn] of cases) {
        try { out.rows.push([label, fn()]); } catch (e) { out.rows.push([label, 'THREW ' + e.message]); }
      }
      out.orderIdx = typeof SOURCE_ORDER !== 'undefined' ? SOURCE_ORDER.indexOf('moanatv') : 'n/a';
      return out;
    });
    console.log('STREAM_SOURCES present :', r.hasSrc);
    console.log('moanatv in SOURCE_ORDER:', r.orderIdx);
    for (const [l, v] of r.rows) console.log('  ' + l.padEnd(18) + '-> ' + v);

    // Now the endpoint that feeds those ids
    const ident = await page.evaluate(async () => {
      const out = {};
      for (const id of ['tt0133093', 'tt6751668']) {
        try {
          const res = await fetch('/api/movie-identity?id=' + id);
          out[id] = { status: res.status, body: (await res.text()).slice(0, 160) };
        } catch (e) { out[id] = { error: e.message }; }
      }
      return out;
    });
    console.log('\n/api/movie-identity:');
    for (const [k, v] of Object.entries(ident)) console.log('  ' + k + ' -> ' + JSON.stringify(v));
  } finally { await browser.close(); }
  console.log('\nDONE');
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
