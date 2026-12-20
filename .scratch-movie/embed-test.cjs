const puppeteer = require('/home/ghost/cine-vault-live/node_modules/puppeteer');
const URLS = [
  ['vidlink-embed','https://vidlink.pro/movie/%ID%'],
  ['smashy','https://embed.smashystream.com/playere.php?imdb=%ID%'],
  ['vidnest','https://vidnest.pro/movie/%ID%'],
  ['vidsrc2','https://vidsrc.to/embed/movie/%ID%'],
  ['vidsrcsu','https://vidsrc.su/embed/movie/%ID%'],
  ['vidsrcpm','https://vidsrc.pm/embed/movie/%ID%'],
  ['vidsrcio','https://vidsrc.io/embed/movie/%ID%'],
  ['embed2','https://www.2embed.cc/embed/imdb/%ID%'],
  ['vidsrcme','https://vsembed.ru/embed/movie/%ID%'],
  ['vidsrcme2','https://vidsrc.me/embed/movie/%ID%'],
];
const id = process.argv[2] || 'tt39664733';
(async () => {
  const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new',
    args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required','--mute-audio'] });
  for (const [name, tpl] of URLS) {
    const url = tpl.replace('%ID%', id);
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
    const res = { name, status:null, videos:0, playing:false, frames:0, t:-1 };
    try {
      const resp = await page.goto(url, { waitUntil:'domcontentloaded', timeout: 25000 });
      res.status = resp && resp.status();
      await new Promise(r=>setTimeout(r, 14000));
      const o = await page.evaluate(() => {
        const vs = [...document.querySelectorAll('video')];
        const fr = [...document.querySelectorAll('iframe')];
        const best = vs.map(v=>({rs:v.readyState, t:v.currentTime, p:v.paused, src:(v.currentSrc||v.src||'').slice(0,60)})).sort((a,b)=>b.rs-a.rs)[0]||null;
        return { videos: vs.length, frames: fr.length, best, title: document.title.slice(0,40), bodyLen: document.body ? document.body.innerText.trim().length : 0 };
      });
      res.videos = o.videos; res.frames = o.frames;
      if (o.best) { res.t = +o.best.t.toFixed(1); res.playing = o.best.rs >= 2 && (o.best.t > 0 || !o.best.p); }
      res.detail = o.best ? `rs=${o.best.rs} t=${(+o.best.t).toFixed(1)} paused=${o.best.p} src=${o.best.src}` : `none text=${o.bodyLen}c title="${o.title}"`;
    } catch (e) { res.detail = 'ERR ' + e.message.slice(0,60); }
    console.log(`${name.padEnd(13)} ${String(res.status).padEnd(4)} vids=${res.videos} frames=${res.frames} ${res.playing?'PLAYS':'     '} ${res.detail}`);
    await page.close().catch(()=>{});
  }
  await browser.close();
})();
