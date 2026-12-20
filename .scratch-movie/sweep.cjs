(async()=>{
const base='http://10.0.0.210:8081';
const j=await fetch(base+'/api/cover-bank?all=1').then(r=>r.json());
const entries=Object.values(j.entries||{});
// prefer titles carrying an imdb id, newest-looking first
const items=entries.filter(e=>e&&(e.imdbId||e.tmdbId)).sort((a,b)=>String(b.releaseDate||'').localeCompare(String(a.releaseDate||''))).slice(0,50);
console.log('sampling',items.length,'of',entries.length);
let ok=0,embed=0,none=0;const rows=[];
for(const m of items){
  const id=String(m.imdbId||m.tmdbId||m.id);
  try{
    const t=await fetch(base+'/api/stream?imdb='+encodeURIComponent(id)+'&type=movie',{signal:AbortSignal.timeout(12000)}).then(r=>r.json());
    const streams=t.streams||[];
    const st=t.resolved?'ok':(streams.length?'embed':'none');
    if(st==='ok')ok++;else if(st==='embed')embed++;else none++;
    rows.push(`${id} | ${(m.title||'').slice(0,28)} | ${st} | streams=${streams.length} | ${t.provider||''}`);
  }catch(e){none++;rows.push(`${id} | ${(m.title||'').slice(0,28)} | ERR | ${e.message.slice(0,30)}`);}
}
console.log(`\nRESOLVED ${ok}  EMBED-ONLY ${embed}  NONE ${none}  of ${items.length}`);
rows.forEach(r=>console.log(r));
})();
