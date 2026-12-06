const http = require('http');
function getJSON(p){return new Promise((r,j)=>{http.get({host:'127.0.0.1',port:9222,path:p},x=>{let d='';x.on('data',c=>d+=c);x.on('end',()=>{try{r(JSON.parse(d))}catch(e){j(e)}})}).on('error',j)})}
const sleep = ms => new Promise(r=>setTimeout(r,ms));

(async () => {
  const pages = await getJSON('/json/list');
  const page = pages.find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  await new Promise(r => ws.addEventListener('open', r));
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result?.result?.value;
  const snap = (tag) => ev(`(()=>{
    const row=document.getElementById('player-source-tabs');
    const ifr=document.querySelector('#player-video-wrap iframe');
    return {tag:${JSON.stringify(tag)}, active: row?Array.from(row.querySelectorAll('.source-tab.active')).map(b=>b.dataset.source):null, src: ifr?ifr.src:null};
  })()`);
  await send('Page.enable'); await send('Runtime.enable');

  await send('Page.navigate', { url: 'https://flixchill.link/?t=' + Date.now() });
  await sleep(8500);

  // 1) TV card
  const tvIdx = await ev(`(()=>{const cs=document.querySelectorAll('.movie-card');for(let i=0;i<cs.length;i++){if((cs[i].dataset.mediaType||'')==='tv')return i}return -1})()`);
  console.log('TV_INDEX', tvIdx);
  if (tvIdx >= 0) {
    await ev(`(()=>{document.querySelectorAll('.movie-card')[${tvIdx}].click();return true})()`);
    await sleep(1500);
    console.log('TV_EARLY', JSON.stringify(await snap('tv-early')));
    await sleep(2500);
    console.log('TV_LATE', JSON.stringify(await snap('tv-late')));
  }

  // 2) Manual "My Server" tab on the open player
  const clicked = await ev(`(()=>{const b=document.querySelector('.source-tab[data-source="server"]'); if(!b) return 'no-tab'; b.click(); return 'clicked'})()`);
  console.log('SERVER_TAB', clicked);
  await sleep(2500);
  console.log('AFTER_SERVER', JSON.stringify(await snap('after-server')));
  ws.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
