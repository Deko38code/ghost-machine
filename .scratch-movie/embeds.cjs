const http=require('http');
const get=(u)=>new Promise(r=>{http.get(u,x=>{let b='';x.on('data',d=>b+=d);x.on('end',()=>{try{r(JSON.parse(b))}catch(e){r({})}})}).on('error',()=>r({}))});
(async()=>{
  const id=process.argv[2]||'tt38515310';
  const j=await get(`http://10.0.0.210:8081/api/stream?imdb=${id}&type=movie`);
  console.log('resolved',j.resolved,'streams',(j.streams||[]).length);
  (j.streams||[]).forEach((s,i)=>console.log(i, s.source, s.status, (s.hostUrl||s.directUrl||'').slice(0,110)));
})();
