const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const MODE = process.argv[2] || 'control';
const URL = process.argv[3] || 'https://flixchill.link/';
const AD = [/cloudflareinsights/i,/googlesyndication/i,/doubleclick/i,/google-analytics/i,/googletagmanager/i,/rmt\.haksterai\.com/i,/amazon-adsystem/i,/taboola/i,/outbrain/i,/adservice/i,/ads\./i];

(async () => {
  const browser = await puppeteer.launch({headless: true, executablePath: '/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio']});
  const page = await browser.newPage();
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0');
  await page.setViewport({width:1440,height:900});
  const blocked=[], failed=[], bad=[], errors=[];
  if (MODE !== 'control') {
    await page.setRequestInterception(true);
    page.on('request', req => {
      const u = req.url();
      if (u.startsWith('data:') || u.startsWith('blob:')) return req.continue();
      let host=''; try { host = new URL(u).hostname; } catch {}
      const third = host && !host.endsWith('flixchill.link');
      const isAd = AD.some(r=>r.test(u));
      const kill = MODE==='thirdparty' ? third : (MODE==='ads' ? isAd : false);
      if (kill) { blocked.push(u.slice(0,140)); return req.abort('blockedbyclient'); }
      req.continue();
    });
  }
  page.on('requestfailed', r => failed.push({u:r.url().slice(0,140), e:r.failure()?.errorText}));
  page.on('response', r => { if (r.status()>=400) bad.push({s:r.status(), u:r.url().slice(0,140)}); });
  page.on('pageerror', e => errors.push(String(e.message).slice(0,200)));
  page.on('console', m => { if (m.type()==='error') errors.push('console:'+m.text().slice(0,160)); });

  await page.goto(URL, {waitUntil:'domcontentloaded', timeout:45000});
  await new Promise(r=>setTimeout(r,3500));
  // dismiss any gate modal
  await page.evaluate(()=>{document.querySelectorAll('button,[role=button]').forEach(b=>{const t=(b.textContent||'').trim();if(/^(continue|enter|accept|i agree|ok)$/i.test(t)&&b.offsetParent)b.click();});});
  await new Promise(r=>setTimeout(r,800));

  const clicked = await page.evaluate(()=>{
    const btn = document.querySelector('.movie-card[data-id]:not(.skeleton) .btn-play');
    if (btn){ btn.scrollIntoView({block:'center'}); btn.click(); return 'btn-play:'+(btn.dataset.id||''); }
    const c = document.querySelector('.movie-card[data-id]:not(.skeleton)');
    if (c){ c.scrollIntoView({block:'center'}); c.click(); return 'card:'+(c.dataset.id||''); }
    return 'none';
  });

  let best = {rs:0,ct:0,w:0,h:0,buffered:0};
  for (let i=0;i<50;i++){
    await new Promise(r=>setTimeout(r,1000));
    const st = await page.evaluate(()=>Array.from(document.querySelectorAll('video')).map(v=>({
      rs:v.readyState, ct:+(v.currentTime||0).toFixed(1), w:v.videoWidth||0, h:v.videoHeight||0,
      buffered:v.buffered&&v.buffered.length?+v.buffered.end(v.buffered.length-1).toFixed(1):0,
      src:(v.currentSrc||v.src||'').slice(0,50), paused:v.paused, err:v.error?v.error.code:0
    })));
    for (const s of st) if (s.ct > best.ct || (s.ct===best.ct && s.rs>best.rs)) best = s;
    if (best.ct > 6) break;
  }
  console.log(JSON.stringify({mode:MODE, clicked, player:best, blockedCount:blocked.length,
    blockedSample:[...new Set(blocked.map(u=>{try{return new URL(u).hostname}catch{return u}}))].slice(0,15),
    failedCount:failed.length, failedSample:failed.filter(f=>/flixchill/.test(f.u)).slice(0,6), badCount:bad.length,
    badSample:bad.slice(0,8), errorCount:errors.length, errors:errors.slice(0,6)}, null, 1));
  await browser.close();
})().catch(e=>{console.error('PROBE FAIL', e.message); process.exit(1);});
