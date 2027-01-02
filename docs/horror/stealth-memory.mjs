import fs from 'node:fs';
import assert from 'node:assert/strict';
export default async function({run,page,press,out}){
  const cdp=await page.context().newCDPSession(page);
  const nodes=new Map(),rows=[];
  cdp.on('WebAudio.audioNodeCreated',({node})=>nodes.set(node.nodeId,node.nodeType));
  cdp.on('WebAudio.audioNodeWillBeDestroyed',({nodeId})=>nodes.delete(nodeId));
  await cdp.send('WebAudio.enable');
  await press('Shift');
  await run(async()=>{
    window.castles=[];
    g.progress.unlocked=3;
    g.progress.clears[4]=1;
    tap('Enter');
    await g.audio.mixer.ready;
    window.walk=await import('/docs/horror/house-path.mjs');
    window.replay=target=>{
      const driver=walk.pilot('east',p,key,look);
      let stopped=false;
      for(let i=0;i<2500&&g.mode==='house';i++){
        if(!stopped&&driver.step()===target)stopped=true;
        tick();
      }
    };
  });
  for(const type of ['retry','return'])for(let i=0;i<10;i++){
    const sample=await run(async type=>{
      if(g.menu.current==='tapes'){tap('ArrowRight');tap('ArrowRight');tap('Enter')}
      if(g.mode!=='house')throw Error(g.mode);
      castles.push(new WeakRef(g.level));
      const old=g.level.sound;
      replay(type==='retry'?'secret':'never');
      if(type==='retry'){
        if(!g.level.killer)throw Error('no wax contact');
        tick(124);tap('KeyR');
        tick(20);
      }else{
        if(g.level.finish!=='safe')throw Error('no escape');
        tap('Enter');tap('Enter');
        tick(40);
      }
      if(!old.closed)throw Error('unreleased sound');
      n.render();
      const {textures,geometries}=n.stats();
      return {textures,geometries,programs:n.renderer.info.programs.length,mode:g.mode};
    },type);
    await page.waitForTimeout(380);
    await cdp.send('HeapProfiler.collectGarbage');
    await cdp.send('HeapProfiler.collectGarbage');
    const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage');
    const audio={};
    for(const name of nodes.values())audio[name]=(audio[name]||0)+1;
    const more=await run(()=>({live:castles.filter(w=>w.deref()).length+(g.mode==='house'?1:0),voices:g.audio.mixer.bank.active.size}));
    const row={type,i,...sample,usedSize,backingStorageSize,...more,nodes:nodes.size,audio};
    rows.push(row);
    console.log(type,i,row.live,row.geometries,row.textures,row.programs,row.nodes,row.usedSize,row.backingStorageSize);
    fs.writeFileSync(out+'/memory.json',JSON.stringify(rows));
  }
  await cdp.detach();
  for(const row of rows)assert.equal(row.live,row.type==='retry'?1:0);
  for(const key of ['textures','geometries','programs'])for(const i of [0,10])
    assert.equal(rows[i+9][key],rows[i+2][key]);
}
