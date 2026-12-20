const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const id = process.argv[2] || 'tt39664733';
const tag = process.argv[3] || 'r1';
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({width:1280,height:800});
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  const api=[]; page.on('request', r => { const u=r.url(); if (/\/api\/(stream|source-probe|hls-proxy|stream-proxy)/.test(u)) api.push(u.replace('https://flixchill.link','').slice(0,110)); });
  await page.goto(`https://flixchill.link/?cvMovieId=${id}&cvType=movie`, {waitUntil:'domcontentloaded', timeout:60000});
  await sleep(7000);
  const modal = await page.evaluate(() => { const m=document.querySelector('#movie-modal'); return m ? {open: m.offsetParent!==null, title:(document.querySelector('#modal-title')||{}).textContent} : null; });
  console.log('modal:', JSON.stringify(modal));
  await page.evaluate(() => { const b=document.querySelector('#modal-trailer'); if(b) b.click(); });
  for (const w of [4000, 6000, 8000, 10000]) {
    await sleep(w);
    const s = await page.evaluate(() => {
      const ov=document.querySelector('#player-overlay');
      const open = !!(ov && ov.classList.contains('open'));
      const frames=[...document.querySelectorAll('#player-overlay iframe')].map(f=>({src:(f.src||'').slice(0,90), w:f.clientWidth,h:f.clientHeight}));
      const vids=[...document.querySelectorAll('#player-overlay video, video#server-video-player')].map(v=>({rs:v.readyState,t:+v.currentTime.toFixed(1),p:v.paused}));
      const n=document.querySelector('#cv-player-notice'); 
      const title=(document.querySelector('#player-title')||{}).textContent||'';
      return {open, frames, vids, notice:(n&&!n.hidden?n.textContent.trim().slice(0,90):''), title};
    });
    console.log(JSON.stringify(s));
    if (s.open) await page.screenshot({path:`/home/ghost/.scratch-movie/p-${id}-${tag}.png`});
  }
  console.log('API:', api.join(' | ').slice(0,600));
  await browser.close();
})();
