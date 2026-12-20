const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const id = process.argv[2] || 'tt39664733';
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({width:1280,height:800});
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  page.on('console', m => { const t=m.text(); if (/CineVault|STREAM|embed|Embed|source/i.test(t)) console.log('  [console]', t.slice(0,140)); });
  await page.goto(`https://flixchill.link/?cvMovieId=${id}&cvType=movie`, {waitUntil:'networkidle2', timeout:60000});
  await new Promise(r=>setTimeout(r,6000));
  const has = await page.$('#modal-trailer');
  console.log('modal play button:', !!has);
  if (has) await page.evaluate(() => document.querySelector('#modal-trailer').click());
  for (const t of [10000, 15000, 12000]) {
    await new Promise(r=>setTimeout(r,t));
  }
  const state = await page.evaluate(() => {
    const ov = document.querySelector('#player-overlay');
    const frames = [...document.querySelectorAll('#player-overlay iframe')].map(f=>({src:(f.src||'').slice(0,100), w:f.clientWidth, h:f.clientHeight, vis:!!(f.offsetParent||f.getClientRects().length)}));
    const vids = [...document.querySelectorAll('video')].map(v=>({id:v.id, rs:v.readyState, t:+v.currentTime.toFixed(1), p:v.paused}));
    const notice = (document.querySelector('#cv-player-notice')||{}).textContent || '';
    return { open: ov? ov.className : null, frames, vids, notice: notice.trim().slice(0,160) };
  });
  console.log(JSON.stringify(state, null, 1));
  const shot = '/home/ghost/.scratch-movie/app-' + id + '.png';
  await page.screenshot({ path: shot });
  console.log('shot', shot);
  await browser.close();
})();
