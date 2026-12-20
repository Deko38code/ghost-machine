const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');

const TITLES = [
  ['tt10098420', 'Drummer Boy (no direct)'],
  ['tt38515310', "A Dog's Perfect Christmas (no direct)"],
  ['tt15239678', 'control (direct vidnest)'],
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox','--disable-setuid-sandbox','--autoplay-policy=no-user-gesture-required','--window-size=1280,800'],
  });
  for (const [id, label] of TITLES) {
    const page = await browser.newPage();
    await page.setViewport({width:1280,height:800});
    const consoleErrs = [], failed = [], playerReqs = [];
    page.on('console', m => { if (m.type()==='error') consoleErrs.push(m.text().slice(0,160)); });
    page.on('requestfailed', r => { const u=r.url(); if(/stream|hls|m3u8|source|embed/i.test(u)) failed.push(u.slice(0,120)+' :: '+(r.failure()&&r.failure().errorText)); });
    page.on('request', r => { const u=r.url(); if(/\/api\/(stream|source-probe|hls-proxy)/.test(u)) playerReqs.push(u.replace(/https:\/\/flixchill\.link/,'').slice(0,140)); });

    const url = `https://flixchill.link/?cvMovieId=${id}&cvType=movie`;
    let out = {id,label,url};
    try {
      await page.goto(url, {waitUntil:'domcontentloaded', timeout:45000});
      await page.waitForSelector('#modal-trailer', {timeout:20000});
      await new Promise(r=>setTimeout(r,600)); // modal auto-open settle
      out.modalTitle = await page.$eval('#modal-title', e=>e.textContent.trim()).catch(()=>null);
      await page.click('#modal-trailer');
      await new Promise(r=>setTimeout(r,22000)); // let the source race run
      out.frames = await page.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>({src:(f.src||'').slice(0,160), vis:!!(f.offsetWidth&&f.offsetHeight)})));
      out.videos = await page.evaluate(()=>[...document.querySelectorAll('video')].map(v=>({src:(v.currentSrc||v.src||'').slice(0,120), ready:v.readyState, t:+v.currentTime.toFixed(2), paused:v.paused, err:v.error?v.error.code:null})));
      out.playerVisible = await page.evaluate(()=>{const p=document.querySelector('#player-overlay,#player,#video-player'); return p? getComputedStyle(p).display!=='none' : null;});
      out.bodyTxt = await page.evaluate(()=>{const p=document.querySelector('#player-status,#player-error,.player-status'); return p?p.textContent.trim().slice(0,200):null;});
    } catch(e){ out.error = e.message.slice(0,200); }
    out.requests = [...new Set(playerReqs)].slice(0,25);
    out.failed = failed.slice(0,10);
    out.consoleErrs = [...new Set(consoleErrs)].slice(0,10);
    console.log('\n===== '+label+' =====');
    console.log(JSON.stringify({id:out.id,title:out.modalTitle,frames:out.frames,videos:(out.videos||[]).filter(v=>v.src&&!/macattack/.test(v.src)),error:out.error||null,reqs:out.requests.length,m3u:out.requests.filter(r=>/hls-proxy/.test(r)).length,failed:out.failed,errs:out.consoleErrs},null,1));
    await page.close();
  }
  await browser.close();
})().catch(e=>{console.error('FATAL',e.message);process.exit(1)});
