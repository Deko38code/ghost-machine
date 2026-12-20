const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const id = process.argv[2] || 'tt39664733';
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({width:1280,height:800});
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  page.on('console', m => { const t=m.text(); if (/CineVault|cvPlayer|probe|race|embed|stream/i.test(t)) console.log('  [con]', t.slice(0,160)); });
  page.on('pageerror', e => console.log('  [err]', String(e).slice(0,160)));
  await page.goto(`https://flixchill.link/?cvMovieId=${id}&cvType=movie`, {waitUntil:'domcontentloaded', timeout:60000});
  await sleep(6000);
  const inv = () => page.evaluate(() => {
    const nodes=[...document.querySelectorAll('[id*=player],[id*=modal],iframe')];
    return nodes.map(n=>({id:n.id||'', tag:n.tagName, cls:(n.className||'').toString().slice(0,60),
      vis: n.getBoundingClientRect().width>0 && getComputedStyle(n).visibility!=='hidden' && getComputedStyle(n).display!=='none',
      src:(n.src||'').slice(0,80)})).slice(0,20);
  });
  console.log('BEFORE:', JSON.stringify(await inv()));
  const btn = await page.evaluate(() => { const b=document.querySelector('#modal-trailer'); if(!b) return 'no-btn'; b.click(); return 'clicked'; });
  console.log('click:', btn);
  for (const w of [5000,5000,8000,10000,10000]) {
    await sleep(w);
    console.log('---', JSON.stringify(await inv()));
  }
  await page.screenshot({path:`/home/ghost/.scratch-movie/p3-${id}.png`});
  await browser.close();
})();
