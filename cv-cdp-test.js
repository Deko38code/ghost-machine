// Minimal CDP driver: navigates, runs JS, prints results. Node 22 global WebSocket.
const http = require('http');

function getJSON(path) {
  return new Promise((res, rej) => {
    http.get({ host: '127.0.0.1', port: 9222, path }, r => {
      let d = '';
      r.on('data', c => (d += c));
      r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}

async function main() {
  let pages = await getJSON('/json/list');
  let page = pages.find(p => p.type === 'page');
  if (!page) {
    page = await new Promise((res, rej) => {
      http.get({ host: '127.0.0.1', port: 9222, path: '/json/new?about:blank', method: 'PUT' }, r => {
        let d = ''; r.on('data', c => (d += c)); r.on('end', () => res(JSON.parse(d)));
      }).on('error', rej);
    });
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method) events.push(m);
  });
  await new Promise(r => ws.addEventListener('open', r));
  const send = (method, params = {}) => new Promise(res => {
    const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params }));
  });
  const evalJS = async (expr, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise });
    if (r.result && r.result.exceptionDetails) return { error: r.result.exceptionDetails.text };
    return r.result && r.result.result ? r.result.result.value : null;
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: 'https://flixchill.link/' });
  await sleep(9000);

  // Find a movie card and open it
  const cards = await evalJS(`(() => {
    const sel = ['.movie-card','.movie-poster','.card','[data-tmdb]','[data-id]'];
    for (const s of sel) { const n = document.querySelectorAll(s); if (n.length) return {sel:s, n:n.length, firstTag:n[0].tagName, cls:n[0].className}; }
    return {sel:null, n:0, title: document.title, bodyLen: document.body.innerHTML.length};
  })()`);
  console.log('CARDS', JSON.stringify(cards));

  await evalJS(`(() => { const c = document.querySelector('.movie-card,.movie-poster,[data-tmdb],[data-id]'); if (c) c.click(); return !!c; })()`);
  await sleep(3500);

  const modal = await evalJS(`(() => {
    const m = document.querySelector('#movie-modal.open, .modal-overlay.open, .modal.open');
    return {open: !!m, buttons: m ? Array.from(m.querySelectorAll('button,a')).slice(0,12).map(b => (b.id||'')+'|'+(b.className||'')+'|'+(b.textContent||'').trim().slice(0,30)) : []};
  })()`);
  console.log('MODAL', JSON.stringify(modal));

  // Click the play/watch control inside the modal
  const clicked = await evalJS(`(() => {
    const m = document.querySelector('#movie-modal.open, .modal-overlay.open, .modal.open') || document;
    const btns = Array.from(m.querySelectorAll('button,a'));
    const b = btns.find(x => /watch|play|▶|stream/i.test((x.id||'')+(x.className||'')+(x.textContent||'')));
    if (b) { b.click(); return (b.id||'')+'|'+(b.className||'')+'|'+(b.textContent||'').trim().slice(0,30); }
    return 'none';
  })()`);
  console.log('CLICKED', JSON.stringify(clicked));

  // Observe the servers row over 3 seconds
  for (const t of [700, 1600, 3200, 6000]) {
    await sleep(t === 700 ? 700 : t - (t === 1600 ? 700 : t === 3200 ? 1600 : 3200));
    const state = await evalJS(`(() => {
      const row = document.getElementById('player-source-tabs');
      const active = row ? Array.from(row.querySelectorAll('.source-tab.active')).map(b => b.dataset.source) : null;
      const order = row ? Array.from(row.querySelectorAll('.source-tab')).slice(0,4).map(b => b.dataset.source) : null;
      const overlay = document.querySelector('#player-overlay');
      const iframe = document.querySelector('#player-video-wrap iframe');
      const vid = document.querySelector('#server-video-player');
      const spinner = document.querySelector('#player-spinner .spinner-text');
      return {t:${t}, open: !!(overlay && overlay.classList.contains('open')), active, order,
              iframeSrc: iframe ? (iframe.src||'').slice(0,60) : null,
              nativeVideo: !!vid, spinner: spinner ? spinner.textContent : null};
    })()`);
    console.log('STATE', JSON.stringify(state));
  }

  const errs = events.filter(e => e.method === 'Runtime.exceptionThrown').map(e => e.params.exceptionDetails.text + ' ' + (e.params.exceptionDetails.exception?.description || '').slice(0, 160));
  console.log('JS_ERRORS', JSON.stringify(errs.slice(0, 5)));
  ws.close();
}
main().catch(e => { console.error('DRIVER_ERROR', e.message); process.exit(1); });
