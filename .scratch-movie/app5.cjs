const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const id = process.argv[2] || 'tt39664733';
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({width:1280,height:800});
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  page.on('framenavigated', f => { if (f === page.mainFrame()) console.log('NAV(main) ->', f.url().slice(0,140)); });
  page.on('dialog', async d => { console.log('DIALOG', d.type(), d.message().slice(0,120)); try{await d.dismiss();}catch{} });
  page.on('request', r => { const u=r.url(); if (/\/api\/(stream|source-probe)/.test(u)) console.log('  REQ', (u.split('/api/')[1]||'').slice(0,55)); });
  await page.goto(`https://flixchill.link/?cvMovieId=${id}&cvType=movie`, {waitUntil:'domcontentloaded', timeout:60000});
  for (let i=0;i<24;i++) {
    await sleep(1000);
    let s; try { s = await page.evaluate(() => {
      const g=id=>document.getElementById(id); const m=g('modal-overlay'), o=g('player-overlay');
      const fr=[...document.querySelectorAll('#player-overlay iframe')].map(f=>f.src.slice(0,60));
      return {m:m?getComputedStyle(m).display:'-', o:o?getComputedStyle(o).display:'-', fr:fr.join(','), url:location.href.slice(0,80)};
    }); } catch(e) { console.log(`t=${i+1}s LOST: ${String(e.message).slice(0,60)}`); continue; }
    console.log(`t=${i+1}s ${JSON.stringify(s)}`);
  }
  await browser.close();
})();
