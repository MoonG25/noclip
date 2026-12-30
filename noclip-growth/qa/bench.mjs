// Runs original and growth against identical map data, renderer, seed and tab size.
import {boot} from './browser.mjs';
import {writeFileSync} from 'node:fs';
const {page,run,wait,done,open}=await boot();
const samples=[];
try{
 const cdp=await page.context().newCDPSession(page);
 for(const before of [true,false]){
  const begin=Date.now();
  await open('?test&seed=1996'+(before?'&classic':''));
  const startup=Date.now()-begin;
  if ((await run(()=>!!__noclip.game.growth))===before)throw Error('Unexpected edition');
  const entry=await run(async()=>{
   const t=performance.now(),n=__noclip;
   await n.startGame(0,1996);
   const gl=n.renderer.getContext();gl.getExtension('WEBGL_debug_renderer_info');
   return {gpu:gl.getParameter(37446),ms:Math.round(performance.now()-t),ua:navigator.userAgent};
  });
  const rows=[];
  for(const quality of [1,0]){
   const row=await run(async q=>{
    const n=__noclip; n.settings.quality=q;n.applySettings();
    n.entity.grace=1e4;n.recording.ready=1e4;
    const next=()=>new Promise(requestAnimationFrame);
    for(let i=0;i<30;i++)await next();
    let last=performance.now(),start=last,dt=[];
    for(let i=0;i<240;i++){
      n.player.yaw+=.002;
      await next();const now=performance.now();
      dt.push(now-last);last=now;if(last-start>8000)break;
    }
    dt.sort((a,b)=>a-b);
    return {quality:q,frames:dt.length,fps:+(1000*dt.length/(last-start)).toFixed(1),mean:+((last-start)/dt.length).toFixed(2),p95:+dt[Math.floor(.95*dt.length)].toFixed(2)};
   },quality);
   rows.push(row);
  }
  const retry=[];
  for(let i=0;i<10;i++){
   const t=await run(async()=>{
    const g=__noclip.game,s=g.growth;
    if(s){g.entity.active=true;g.go('caught',0);await s.result;g.go('dead');await Promise.resolve()}
    const t=performance.now();
    if(s)await s.retry();else g.record(0,1996);
    await new Promise(requestAnimationFrame);
    if(g.mode!=='playing')throw Error(g.mode);
    return Math.round(performance.now()-t);
   });
   await cdp.send('HeapProfiler.collectGarbage');
   const heap=await cdp.send('Runtime.getHeapUsage');
   const mem=await run(()=>__noclip.renderer.info.memory);
   retry.push({ms:t,mb:+(heap.usedSize/1048576).toFixed(1),...mem});
  }
  const result={before,entry,startup,rows,retry};
  samples.push(result);console.log(result);
 }
 writeFileSync(new URL('./performance.json',import.meta.url),JSON.stringify(samples,null,2));
}finally{await done()}
