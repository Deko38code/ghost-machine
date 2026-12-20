const puppeteer = require('/home/ghost/haksterAi/node_modules/puppeteer');

const CASES = [
  { label: 'encoded 603 (The Matrix)', url: 'https://moanatv.lfmx.app/movie/watch/X7Rbb5HT', expect: 'good' },
  { label: 'encoded 496243 (Parasite)', url: 'https://moanatv.lfmx.app/movie/watch/lNj5EiGA', expect: 'good' },
  { label: 'encoded 1399 (GoT S1E1)',    url: 'https://moanatv.lfmx.app/tv/watch/aj4tNvLS?s=1&e=1', expect: 'good' },
  { label: 'CONTROL plain 603',          url: 'https://moanatv.lfmx.app/movie/watch/603', expect: 'bad' },
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu',
           '--user-data-dir=/home/ghost/scratch/moanaprobe/profile'],
  });
  try {
    for (const c of CASES) {
      const page = await browser.newPage();
      await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
      await page.setViewport({ width: 1280, height: 800 });
      let netErr = [];
      page.on('requestfailed', r => netErr.push(r.url().slice(0, 90) + ' :: ' + (r.failure() && r.failure().errorText)));
      try {
        await page.goto(c.url, { waitUntil: 'networkidle2', timeout: 25000 });
      } catch (e) { /* timeout is data, not a crash */ }
      await new Promise(r => setTimeout(r, 6000));
      const r = await page.evaluate(() => {
        const vids = [...document.querySelectorAll('video')].map(v => ({
          src: (v.currentSrc || v.src || '').slice(0, 80),
          dur: isFinite(v.duration) ? Math.round(v.duration) : null,
          rs: v.readyState,
        }));
        const iframes = [...document.querySelectorAll('iframe')].map(f => (f.src || '').slice(0, 90));
        const txt = (document.body && document.body.innerText || '').replace(/\s+/g, ' ').trim();
        return {
          title: document.title,
          h1: (document.querySelector('h1') && document.querySelector('h1').innerText || '').trim().slice(0, 80),
          vids, iframes,
          notFound: /not found|no sources|error/i.test(txt),
          head: txt.slice(0, 240),
        };
      });
      console.log('\n=== ' + c.label + ' [' + c.expect + '] ===');
      console.log('title  :', r.title);
      console.log('h1     :', r.h1);
      console.log('videos :', JSON.stringify(r.vids));
      console.log('iframes:', JSON.stringify(r.iframes));
      console.log('notfnd :', r.notFound);
      console.log('head   :', r.head);
      if (netErr.length) console.log('neterr :', JSON.stringify(netErr.slice(0, 4)));
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log('\nDONE');
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
