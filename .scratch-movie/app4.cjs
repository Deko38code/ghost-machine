const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const id = process.argv[2] || 'tt39664733';
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({width:1280,height:800});
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  page.on('request', r => { const u=r.url(); if (/\/api\/(stream|source-probe)/.test(u)) console.log(`  REQ ${((u.split('/api/')[1]||'').slice(0,60))} @${Date.now()%1000000}`); });
  page.on('response', async r => { const u=r.url(); if (/\/api\/(stream|source-probe)/.test(u)) {
    let body=''; try { body = (await r.text()).slice(0,220); } catch {}
    console.log(`  RES ${r.status()} ${((u.split('/api/')[1]||'').slice(0,50))} :: ${body.replace(/\s+/g,' ')}`);
  }});
  await page.goto(`https://flixchill.link/?cvMovieId=${id}&cvType=movie`, {waitUntil:'domcontentloaded', timeout:60000});
  let last='';
  for (let i=0;i<80;i++) {
    await sleep(500);
    const s = await page.evaluate(() => {
      const g=id=>document.getElementById(id);
      const m=g('modal-overlay'), o=g('player-overlay');
      const fr=[...document.querySelectorAll('#player-overlay iframe')].map(f=>f.src.slice(0,70));
      const vid=g('server-video-player');
      return {m: m?getComputedStyle(m).display:'-', o: o?getComputedStyle(o).display:'-',
        fr: fr.join(','), v: vid?`rs${vid.readyState}/${vid.currentTime.toFixed(1)}/${vid.paused}`:'-',
        note:(g('cv-player-notice')||{}).textContent||''};
    });
    const k=JSON.stringify(s); if (k!==last) { console.log(`t=${(i*0.5+0.5).toFixed(1)}s ${k}`); last=k; }
  }
  await page.screenshot({path:`/home/ghost/.scratch-movie/p4-${id}.png`});
  await browser.close();
})();
