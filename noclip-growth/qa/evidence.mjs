// Follow all four channels with a blank test vault. Position at interactables,
// but earn records through E and real camera projections through X.
import {boot,collect} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,run,wait,press,click,done,open,shot}=await boot('?test&seed=1996');
try{
 for(let n=0;n<5;n++){
  const i=Math.min(n,3),job=[null,'secret',null,null,'final'][n];
  if(i===0)await click('[data-action=lab]');
  await click('[data-tabid=home]');await click('[data-level="'+i+'"]');
  if(i===0){
    await click('[data-tabid=pact]');await click('[data-pact=keep]');
    await wait(()=>__noclip.game.growth.p.oath==='keep');
  }
  if(job){
    await click('[data-tabid=contracts]');await click('[data-job="'+job+'"]');
    await pageJob(job);
  }
  await click(n===4?'[data-do=retry]':i?'[data-do=next]':'[data-do=start]');await wait(()=>__noclip.game.mode==='playing');
  await run(collect,'tape');
  if(job){
    await run(()=>{
      const g=__noclip.game,l=g.level,p=g.player, t=l.items.find(t=>t.type===g.goal.item);
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16,x=t.x+Math.sin(a)*1.35,z=t.z+Math.cos(a)*1.35;
        if(l.hitsCollider(x,z,.32)||!l.lineOfSight(x,z,t.x,t.z))continue;
        p.pos.set(x,0,z);p.yaw=a;p.pitch=Math.atan2(t.object.position.y-1.62,1.35);p.flashOn=true;
        g.update(.04);return;
      }
      throw Error('no photo position');
    });
    await press('x');
    assert.equal(await run(()=>{const g=__noclip.game;return g.growth.a.events.some(e=>e.type==='photo'&&e.data.subject===g.goal.item)}),true);
    if(i===3)await shot('05-evidence');
  }
  await run(()=>{
    const g=__noclip.game;
    for(const note of g.level.items.filter(t=>t.type==='note').slice(0,2)){
      g.player.pos.set(note.x,0,note.z);g.update(.04);
      if(g.target!==note)throw Error('note out of reach');
      __noclip.interact();if(g.mode==='reading')__noclip.interact();
    }
  });
  if(i!==2)for(let j=0;j<3;j++)await run(collect,['fuse','key','','breaker'][i]);
  await run(collect,'exit');await wait(()=>__noclip.game.growth.r?.outcome==='escape');
  const row=await run(()=>{const s=__noclip.game.growth;return [s.p.archive.length,s.r.jobs.passed,s.p.corruption,s.p.humanity,s.p.finalContract]});
  console.log('channel',i,row);
  assert.deepEqual(row,[i+1,!!job,0,70+i*10,n===4]);
  if(i===1){await open();await wait(()=>__noclip.game.growth.r?.jobs.passed)}
 }
 await click('[data-tabid=finale]');await click('[data-evolve=return]');
 await wait(()=>__noclip.game.growth.p.conclusions.length===1);
 assert.equal(await run(()=>__noclip.game.growth.p.conclusions[0].path),'hidden');
 await open();await wait(()=>__noclip.game.growth.r);
 const max=await run(async()=>{
   const s=__noclip.game.growth,g=s.g;
   const {policy}=await import('/noclip-growth/economy/config.js');
   await s.v.tx('test-only-max',p=>{p.upgrades=Object.fromEntries(Object.entries(policy.growth).map(([key,def])=>[key,def[3]??5]))});
   await s.start(0,1996);
   const {noise,stamina,sprint,battery,drain}=g.player.mods;
   if(!__noclip.spawn(1.5))throw Error('contact layout');
   const {x,z}=g.player.pos;
   if(!g.entity.hear(x,z,17*noise))throw Error('inaudible');
   for(let j=0;j<60&&g.mode==='playing';j++)g.update(.025);
   return {noise,stamina,sprint,battery,drain,mode:g.mode};
 });
 console.log('max',max);
 assert.deepEqual(max,{noise:.85,stamina:1.25,sprint:1.05,battery:1.35,drain:.8,mode:'caught'});
}finally{await done()}
function pageJob(id){return page.waitForFunction(k=>__noclip.game.growth.p.jobs.selected===k,id)}
