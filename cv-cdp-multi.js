const http = require('http');
function getJSON(p){return new Promise((r,j)=>{http.get({host:'127.0.0.1',port:9222,path:p},x=>{let d='';x.on('data',c=>d+=c);x.on('end',()=>{try{r(JSON.parse(d))}catch(e){j(e)}})}).on('error',j)})}
const sleep = ms => new Promise(r=>setTimeout(r,ms));

(async () => {
  const pages = await getJSON('/json/list');
  const page = pages.find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map(); const errs = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.text);
  });
  await new Promise(r => ws.addEventListener('open', r));
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result?.result?.value;
  await send('Page.enable'); await send('Runtime.enable');

  const results = [];
  for (const idx of [0, 25, 60]) {
    await send('Page.navigate', { url: 'https://flixchill.link/?t=' + Date.now() });
    await sleep(8000);
    const card = await ev(`(()=>{const c=document.querySelectorAll('.movie-card')[${idx}];return c?{id:c.dataset.id,title:c.dataset.title,type:c.dataset.mediaType}:null})()`);
    if (!card) { results.push({ idx, card: null }); continue; }
    await ev(`(()=>{const c=document.querySelectorAll('.movie-card')[${idx}];if(c)c.click();return true})()`);
    await sleep(4000);
    const st = await ev(`(()=>{
      const row=document.getElementById('player-source-tabs');
      const active=row?Array.from(row.querySelectorAll('.source-tab.active')).map(b=>b.dataset.source):null;
      const ifr=document.querySelector('#player-video-wrap iframe');
      const vid=document.querySelector('#server-video-player');
      return {active, iframe: ifr?(ifr.src||'').slice(0,70):null, native: !!vid};
    })()`);
    results.push({ idx, card, ...st });
  }
  console.log(JSON.stringify({ results, errors: errs.slice(0, 3) }, null, 1));
  ws.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
