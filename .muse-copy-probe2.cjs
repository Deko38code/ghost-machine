const fs=require('fs'),os=require('os'),path=require('path');
const cfg=JSON.parse(fs.readFileSync(path.join(os.homedir(),'.hakster','config.json'),'utf8'));
const base=process.env.PROBE_BASE||'http://127.0.0.1:3580';
const lane=process.env.LANE||undefined;
const body={product:process.env.PRODUCT||'haksterai',platform:'telegram'};
if(lane) body.lane=lane;
const t=Date.now();
fetch(base+'/api/meta-agent/muse/copy',{method:'POST',headers:{'x-api-key':cfg.apiKey,'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(Number(process.env.TMO||60000))})
 .then(r=>r.json())
 .then(j=>{console.log('elapsed_ms',Date.now()-t);console.log(JSON.stringify({ok:j.ok,source:j.source,provider:j.provider,model:j.model,chars:j.chars,rejected:j.rejected,error:j.error,text:j.text},null,2));})
 .catch(e=>{console.log('elapsed_ms',Date.now()-t);console.log('ERR',e.message);});
