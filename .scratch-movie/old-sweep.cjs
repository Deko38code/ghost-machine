const http = require('http');
const ids = ['tt0111161','tt0068646','tt0468569','tt1375666','tt0816692','tt0133093','tt0109830','tt4154796','tt0848228','tt6751668','tt15398776','tt1160419','tt13443470','tt1745960','tt6710474','tt0110912'];
const get = (u) => new Promise((res) => {
  const t = setTimeout(() => res({t:'timeout'}), 15000);
  http.get(u, r => { let b=''; r.on('data',d=>b+=d); r.on('end',()=>{clearTimeout(t); try{res(JSON.parse(b))}catch(e){res({t:'parse', s:r.statusCode})} }); }).on('error',e=>{clearTimeout(t);res({t:'err',m:e.message})});
});
(async()=>{
  for (const id of ids) {
    const t0=Date.now();
    const j = await get(`http://10.0.0.210:8081/api/stream?imdb=${id}&type=movie`);
    const st = Array.isArray(j.streams)?j.streams.length:0;
    const dir = (j.streams||[]).filter(s=>s.status==='live'||s.directUrl&&s.status!=='embed').length;
    console.log(id, (Date.now()-t0)+'ms', 'resolved='+!!j.resolved, 'provider='+(j.provider||'-'), 'streams='+st);
  }
})();
