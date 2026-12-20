const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const id = process.argv[2] || 'tt39664733';
const bypass = process.argv[3] === 'nosw';
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({width:1280,height:800});
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  if (bypass) { const c = await page.createCDPSession(); await c.send('Network.enable'); await c.send('Network.setBypassServiceWorker',{bypass:true}); console.log('SW BYPASSED'); }
  await page.evaluateOnNewDocument(() => {
    window.__navlog = [];
    const rec = (w,e) => { try { window.__navlog.push(w+' '+(e||'')+' :: '+(new Error().stack||'').split('\n').slice(2,7).join(' | ')); } catch(_){} };
    try {
      const d = Object.getOwnPropertyDescriptor(Location.prototype,'href');
      if (d && d.set) Object.defineProperty(Location.prototype,'href',{ configurable:true, enumerable:d.enumerable, get:d.get,
        set(v){ rec('location.href=', v); return d.set.call(this,v); } });
    } catch(e) { rec('patchfail', e.message); }
    ['reload','assign','replace'].forEach(fn => { const o=Location.prototype[fn]; if(o) Location.prototype[fn]=function(...a){ rec('location.'+fn, a[0]); return o.apply(this,a); }; });
    const oo=window.open; window.open=function(u,...r){ rec('window.open',u); return oo.call(window,u,...r); };
    document.addEventListener('DOMContentLoaded', () => { const m=document.querySelector('meta[http-equiv=refresh]'); if(m) rec('META-REFRESH', m.content); });
    if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) navigator.serviceWorker.addEventListener('controllerchange',()=>rec('controllerchange'));
  });
  page.on('framenavigated', f => { if (f === page.mainFrame()) console.log('NAV ->', f.url().slice(0,110)); });
  await page.goto(`https://flixchill.link/?cvMovieId=${id}&cvType=movie`, {waitUntil:'domcontentloaded', timeout:60000});
  for (let i=0;i<10;i++) {
    await sleep(1000);
    let s; try { s = await page.evaluate(() => ({ m:(()=>{const e=document.getElementById('modal-overlay');return e?getComputedStyle(e).display:'-'})(),
      o:(()=>{const e=document.getElementById('player-overlay');return e?getComputedStyle(e).display:'-'})(), nav:(window.__navlog||[]) })); }
    catch(e) { console.log(`t=${i+1}s LOST`); continue; }
    console.log(`t=${i+1}s m=${s.m} o=${s.o} navlog=${s.nav.length}`);
    s.nav.forEach(n=>console.log('   >', n.slice(0,260)));
  }
  await browser.close();
})();
