const http = require('http');
function getJSON(p){return new Promise((r,j)=>{http.get({host:'127.0.0.1',port:9222,path:p},x=>{let d='';x.on('data',c=>d+=c);x.on('end',()=>{try{r(JSON.parse(d))}catch(e){j(e)}})}).on('error',j)})}
const sleep = ms => new Promise(r=>setTimeout(r,ms));

(async () => {
  const pages = await getJSON('/json/list');
  const page = pages.find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map(); const probes = []; const reqs = [];
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
    if (m.method === 'Network.requestWillBeSent') {
      const u = m.params.request.url;
      if (u.includes('/api/source-probe')) probes.push({ url: u.slice(0,140), t: Date.now() });
      if (u.includes('/api/stream') || u.includes('/api/movie')) reqs.push(u.slice(0, 90));
    }
    if (m.method === 'Network.responseReceived') {
      const u = m.params.response.url;
      if (u.includes('/api/source-probe')) {
        const p = probes.find(x => !x.status);
        if (p) p.status = m.params.response.status;
      }
    }
  });
  await new Promise(r => ws.addEventListener('open', r));
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result?.result?.value;
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Page.navigate', { url: 'https://flixchill.link/?t=' + Date.now() });
  await sleep(8000);

  const n = await ev(`(()=>{const cs=document.querySelectorAll('.movie-card');for(let i=0;i<cs.length;i++){if(cs[i].dataset.title==='Elf')return i}return -1})()`);
  console.log('ELF_INDEX', n);
  const snap = () => ev(`(()=>{
    const row=document.getElementById('player-source-tabs');
    const ifr=document.querySelector('#player-video-wrap iframe');
    const vid=document.querySelector('#server-video-player');
    return {active: row?Array.from(row.querySelectorAll('.source-tab.active')).map(b=>b.dataset.source):null,
            src: ifr?ifr.src:null, native: !!vid};
  })()`);
  let early = null;
  if (n >= 0) {
    await ev(`(()=>{document.querySelectorAll('.movie-card')[${n}].click();return true})()`);
    await sleep(1300);
    early = await snap();
    await sleep(3500);
  }
  const st = await ev(`(()=>{
    const row=document.getElementById('player-source-tabs');
    const ifr=document.querySelector('#player-video-wrap iframe');
    return {active: row?Array.from(row.querySelectorAll('.source-tab.active')).map(b=>b.dataset.source):null,
            iframe: ifr?ifr.src:null,
            movieData: (()=>{try{return JSON.stringify((window.__cvDebug||{}))}catch(e){return 'n/a'}})()};
  })()`);
  console.log('EARLY', JSON.stringify(early));
  console.log('STATE', JSON.stringify(st));
  console.log('PROBES', JSON.stringify(probes));
  ws.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
