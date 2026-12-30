import {boot,collect} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,click,press,shot,run,wait,done}=await boot();
try{
 await click('[data-action=lab]');
 await run(async()=>{
   const s=__noclip.game.growth;
   await s.v.tx('testprofile',p=>{p.xp=11100;p.progress.unlocked=3;p.progress.clears[3]=1;p.cr=800;
     p.upgrades={noise:5,stamina:5,battery:5,walk:5,drain:5};p.skills.owned=[182];p.skills.equipped=[182]});
   s.syncProfile();s.ui.open('crew')
 });
 await shot('04-crew');await click('[data-tabid=risk]');await click('[data-risk=DREAD]');
 await wait(()=>__noclip.game.growth.p.risk.difficulty==='DREAD');await shot('04-risk');
 const observed=await run(async()=>{
   const g=__noclip.game,s=g.growth,seen=[];
   for(const key of ['EXPLORER','SURVIVOR','DREAD','NIGHTMARE','HELL','NOCLIP']){
    await s.v.tx(key,p=>{p.risk.difficulty=key;p.risk.flags=['hardcore','elite','dual','sealed','dark','corrupt']});
    await s.start(2,1996);
    const wet=g.level.layout.water.indexOf(1);g.player.pos.set(g.level.grid.centerX(wet),0,g.level.grid.centerZ(wet));
    for(let j=0;j<80;j++)g.update(.04);
    g.go('caught');
    if(g.mode!=='playing'||g.entity.active||g.entity.mesh.parent||s.echo||s.a.flags.length!==3)throw Error('pool safety');
    seen.push(s.a.difficulty);await s.abandon();
   }
   await s.v.tx('original',p=>{p.risk.original=true});
   await s.start(0,1996);
   const base=[g.player.mods.noise,g.player.mods.stamina,g.player.mods.battery,s.a.risk,s.a.skills.equipped.length];
   await s.abandon();
   await s.v.tx('normal',p=>{p.risk.original=false;p.risk.difficulty='DREAD';p.risk.flags=['sealed','elite','dual']});
   await s.start(0,1995);
   const now=[g.player.mods.noise,g.player.mods.stamina,s.a.risk,!!s.echo,g.level.exit.kind];
   g.entity.active=true;g.entity.mesh.visible=true;g.entity.pos.copy(g.player.pos);g.entity.pos.z-=.24;
   g.update(.02);
   if(g.mode==='playing')__noclip.caught(0);
   await s.result;
   return {base,now,seen};
 });
 assert.deepEqual(observed.base,[1,1,1,100,0]);assert.deepEqual(observed.now,[.85,1.25,210,true,'pending']);
 await wait(()=>__noclip.game.growth.ui.page==='report');
 await click('[data-tabid=collection]');await shot('04-collection');
 await click('[data-tabid=mastery]');await click('[data-master=deep]');
 await wait(()=>__noclip.game.growth.p.mastery.deep);
 await run(async()=>{const s=__noclip.game.growth;await s.start(3,314);__noclip.view(0);__noclip.player.flashOn=true});
 await wait(()=>__noclip.game.levelT>3.8);await shot('04-deep');
 assert.equal(await run(()=>__noclip.game.level.theme.W),21);
 for(let i=0;i<3;i++)await run(collect,'breaker');
 await wait(()=>__noclip.game.level.exit.kind==='door');await run(collect,'exit');
 await wait(()=>__noclip.game.growth.r?.outcome==='escape');
 assert.ok(await run(()=>__noclip.game.growth.p.collection.tapes.includes('deep')));
 await click('[data-tabid=mastery]');await shot('04-mastery');
 await page.removeAllListeners('dialog');page.once('dialog',d=>d.dismiss());
 await click('[data-master=prestige]');assert.equal(await run(()=>__noclip.game.growth.p.mastery.prestige),0);
 page.once('dialog',d=>d.accept());await click('[data-master=prestige]');await wait(()=>__noclip.game.growth.p.mastery.prestige===1);
 const data=await run(async()=>{const s=__noclip.game.growth;return [s.p.upgrades,(await s.v.backup('prestige')).profile.upgrades.noise]});
 assert.deepEqual(data,[{},5]);
 console.log('stage4 ok',observed);
} catch(e){console.log((await page.locator('body').innerText()).slice(-600));throw e}finally{await done()}
