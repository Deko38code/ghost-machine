const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const id = process.argv[2] || 'tt39664733';
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({width:1280,height:800});
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  await page.evaluateOnNewDocument(() => {
    window.__navlog = [];
    const rec = (what, extra) => { try { window.__navlog.push(what + ' :: ' + (extra||'') + ' :: ' + (new Error().stack||'').split('\n').slice(1,6).join(' | ')); } catch(e){} };
    const origReload = Location.prototype.reload;
    Location.prototype.reload = function(...a){ rec('location.reload'); return origReload.apply(this,a); };
    const origAssign = Location.prototype.assign;
    Location.prototype.assign = function(u){ rec('location.assign', u); return origAssign.call(this,u); };
    const origReplace = Location.prototype.replace;
    Location.prototype.replace = function(u){ rec('location.replace', u); return origReplace.call(this,u); };
    const oo = window.open; window.open = function(u,...r){ rec('window.open', u); return oo.call(window,u,...r); };
    window.addEventListener('beforeunload', () => { try { localStorage.setItem('__unloadstack', JSON.stringify(window.__navlog)); } catch(e){} });
    if (navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('controllerchange', () => rec('controllerchange'));
      navigator.serviceWorker.ready.then(r => { r.addEventListener('controllerchange', () => rec('reg.controllerchange')); }).catch(()=>{});
    }
  });
  page.on('framenavigated', f => { if (f === page.mainFrame()) console.log('NAV(main) ->', f.url().slice(0,120)); });
  page.on('pageerror', e => { const m=String(e); if (!/context was destroyed/i.test(m)) console.log('ERR', m.slice(0,160)); });
  await page.goto(`https://flixchill.link/?cvMovieId=${id}&cvType=movie`, {waitUntil:'domcontentloaded', timeout:60000});
  for (let i=0;i<12;i++) {
    await sleep(1000);
    let s; try { s = await page.evaluate(() => ({
      m:(()=>{const e=document.getElementById('modal-overlay');return e?getComputedStyle(e).display:'-'})(),
      o:(()=>{const e=document.getElementById('player-overlay');return e?getComputedStyle(e).display:'-'})(),
      nav:(window.__navlog||[]).slice(-6),
      saved:(()=>{try{return JSON.parse(localStorage.getItem('__unloadstack')||'[]').slice(-6)}catch(e){return[]}})(),
    })); } catch(e) { console.log(`t=${i+1}s LOST`); continue; }
    console.log(`t=${i+1}s m=${s.m} o=${s.o}`);
    if (s.nav.length) s.nav.forEach(n=>console.log('   NAVLOG', n.slice(0,300)));
    if (s.saved.length) s.saved.forEach(n=>console.log('   SAVED ', n.slice(0,300)));
  }
  await browser.close();
})();
