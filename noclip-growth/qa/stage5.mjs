import {boot,collect} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,click,press,shot,run,wait,open,done}=await boot('?test&seed=1996',1440,860);
try{
 await click('[data-action=lab]');
 await run(async()=>{const s=__noclip.game.growth;
  await s.v.tx('test-only',p=>{p.archive=[0,1,2,3];p.progress.unlocked=3;p.xp=6500;p.tf=5;
   p.corruption=75;p.humanity=70;p.clearance=2;p.skills.owned=[188,189,200];p.skills.equipped=[200];p.jobs.selected='quiet'
  });
  s.syncProfile();s.ui.open('pact');
 });
 await click('[data-aspect=doll]');await wait(()=>__noclip.game.growth.p.corruption===90);
 await click('[data-pact=keep]');await wait(()=>__noclip.game.growth.p.oath==='keep');
 await click('[data-do=start]');await wait(()=>__noclip.game.mode==='playing');
 await press('t');await wait(()=>__noclip.game.growth.p.corruption===100);await press('t');
 await run(()=>{const s=__noclip.game.growth;const q=s.annex;__noclip.player.pos.set(q.door.x,0,q.door.z);__noclip.player.yaw=q.yaw;__noclip.player.pitch=-.07;__noclip.player.flashOn=true});
 await wait(()=>__noclip.game.levelT>=4);await shot('05-annex');
 await run(()=>{const s=__noclip.game.growth;__noclip.player.pos.set(s.annex.x,0,s.annex.z)});
 await press('k');await wait(()=>__noclip.game.growth.p.darkRecord);
 await open();await click('[data-do=resume]');await wait(()=>__noclip.game.mode==='playing');
 assert.deepEqual(await run(()=>{const s=__noclip.game.growth;return [s.a.corruption,s.a.skills.uses[200],s.mutationStage,s.a.darkRecord]}),[100,1,3,true]);
 await run(collect,'note');
 for(let i=0;i<3;i++)await run(collect,'fuse');
 await run(collect,'exit');await wait(()=>__noclip.game.growth.r?.outcome==='escape');
 await click('[data-tabid=pact]');await shot('05-before');
 for(let i=0;i<4;i++){
  await click('[data-pact=purify]');await page.waitForFunction(n=>__noclip.game.growth.p.corruption===n,75-i*25);
 }
 await shot('05-after');
 assert.deepEqual(await run(()=>{const p=__noclip.game.growth.p;return [p.corruption,p.humanity,p.aspect,p.archive.length]}),[0,97,null,4]);
 await press('r');await wait(()=>__noclip.game.mode==='playing');
 assert.equal(await run(()=>__noclip.game.growth.mutationStage),0);
 await run(()=>{const p=__noclip.player;__noclip.view(0);p.flashOn=true});await wait(()=>__noclip.game.levelT>=4);await shot('05-clean');
 await run(async()=>{const s=__noclip.game.growth;s.g.go('hold');await s.abandon();s.ui.open('home')});
 await click('[data-level="3"]');await click('[data-do=start]');await wait(()=>__noclip.game.mode==='playing');
 for(let i=0;i<3;i++)await run(collect,'breaker');
 await run(collect,'exit');await wait(()=>__noclip.game.growth.r?.outcome==='escape');
 const cash=await run(()=>__noclip.game.growth.p.cr);
 await click('[data-tabid=finale]');await shot('05-finale');
 await click('[data-evolve=return]');await wait(()=>__noclip.game.growth.p.conclusions.length>0);
 await open();await wait(()=>__noclip.game.growth.r);
 assert.deepEqual(await run(()=>{const p=__noclip.game.growth.p;return [p.conclusions[0].path,p.cr,p.history.length,p.corruption]}),['freedom',cash,2,0]);
 await click('[data-do=end]');await wait(()=>__noclip.game.mode==='ending');
 assert.equal(await run(()=>__noclip.game.growth.p.cr),cash);
 console.log('stage5 ok · maximum corruption, recovery, original ending, single payout');
} catch(e){console.log((await page.locator('body').innerText()).slice(-850));throw e}finally{await done()}
