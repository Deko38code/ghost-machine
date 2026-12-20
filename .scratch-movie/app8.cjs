const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const id = process.argv[2] || 'tt39664733';
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({width:1280,height:800});
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Page.enable');
  cdp.on('Network.requestWillBeSent', e => {
    if (e.type === 'Document') {
      console.log('DOC-REQ', (e.request.url||'').slice(0,100));
      const i = e.initiator || {};
      console.log('   initiator:', i.type, i.url ? 'url=' + String(i.url).slice(0,100) : '', i.lineNumber !== undefined ? `line=${i.lineNumber}` : '');
      if (i.stack) console.log('   stack:', (i.stack.callFrames||[]).slice(0,6).map(f=>`${f.functionName||'(anon)'}@${(f.url||'').split('/').pop()}:${f.lineNumber+1}`).join(' <- '));
      if (e.frameId) console.log('   frameId:', e.frameId.slice(0,8));
    }
  });
  cdp.on('Page.frameNavigated', e => { if (!e.frame.parentId) console.log('MAIN-NAV', (e.frame.url||'').slice(0,100)); });
  await page.goto(`https://flixchill.link/?cvMovieId=${id}&cvType=movie`, {waitUntil:'domcontentloaded', timeout:60000});
  await sleep(9000);
  await browser.close();
})();
