import { createRequire } from 'node:module';
const require = createRequire('/home/ghost/haksterAi/package.json');
const puppeteer = require('puppeteer');
const b = await puppeteer.launch({headless:'new',executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu']});
for (const w of [360,390,1920]) {
  const p = await b.newPage();
  await p.setViewport({width:w,height:w===1920?1080:800});
  await p.goto('http://127.0.0.1:8090/',{waitUntil:'networkidle2',timeout:20000}).catch(()=>{});
  await new Promise(r=>setTimeout(r,700));
  const r = await p.evaluate(()=>{
    const c=document.querySelector('.card'); const cr=c.getBoundingClientRect();
    const m=document.querySelector('main'); const mr=m.getBoundingClientRect();
    return { firstCardLeft:Math.round(cr.left), firstCardRight:Math.round(cr.right),
             mainLeft:Math.round(mr.left), viewW:document.documentElement.clientWidth };
  });
  console.log(w, JSON.stringify(r));
  await p.close();
}
await b.close();
