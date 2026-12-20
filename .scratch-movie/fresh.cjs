const http=require('http');
const get=(u,ms=20000)=>new Promise(r=>{const t=setTimeout(()=>r({__t:1}),ms);http.get(u,x=>{let b='';x.on('data',d=>b+=d);x.on('end',()=>{clearTimeout(t);try{r(JSON.parse(b))}catch(e){r({__p:r.statusCode})}})}).on('error',e=>{clearTimeout(t);r({__e:e.message})})});
(async()=>{
  const cb=await get('http://10.0.0.210:8081/api/cover-bank?all=1',40000);
  const ent=Object.values(cb.entries||{});
  ent.sort((a,b)=>String(b.releaseDate||'').localeCompare(String(a.releaseDate||'')));
  const top=ent.slice(0,8);
  for(const e of top){
    const j=await get(`http://10.0.0.210:8081/api/stream?imdb=${e.imdbId}&type=movie`);
    console.log((e.imdbId||'?'), String(e.releaseDate||'').slice(0,10), (e.title||'').slice(0,28).padEnd(28),
      'resolved='+!!j.resolved, 'fallback='+(j.fallback||'-'), 'warming='+!!j.warming, 'streams='+((j.streams||[]).length));
  }
})();
