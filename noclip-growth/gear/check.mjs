// NOCLIP 성장판 전용 · 실제 저장, 재접속, 하운드 반응, 정상등 판정
import assert from 'node:assert/strict';
import {boot} from '../qa/browser.mjs';
const {click,run,press,open,wait,done,page}=await boot();
try{
  await click('[data-action=lab]');
  await run(async()=>{
    const s=__noclip.game.growth;
    if(!s.v.test)throw Error('테스트 전용');
    await s.v.tx('fixture',p=>{p.cr=900;p.upgrades.slots=2;p.progress.unlocked=3;});
    s.ui.open('gear');
  });
  for(const id of ['cell','lamp','lure','stick','shoe']){
    await click('[data-gear=buy][data-part='+id+']');
    await page.waitForFunction(id=>{const p=__noclip.game.growth.p;return p.stock[id]||p.gear.owned.includes(id);},id);
    if(id!=='cell'){
      await click('[data-gear=wear][data-part='+id+']');
      await page.waitForFunction(id=>{const t=__noclip.game.growth.p.gear;return t.pack.includes(id)||t.accessory===id;},id);
    }
  }
  await click('[data-do=start]');
  await wait(()=>__noclip.game.mode==='playing');
  await run(()=>{const p=__noclip.game.player;p.flashlight.battery=30;});
  await press('b');
  await wait(()=>__noclip.game.growth.p.stock.cell===0);
  await press('4');
  await wait(()=>__noclip.game.growth.p.stock.stick===0);
  await open();
  await click('[data-do=resume]');
  await wait(()=>__noclip.game.mode==='playing');
  await press('b');
  const signal=await run(()=>{
    const g=__noclip.game,s=g.growth;
    return [g.player.battery,g.player.mods.noise,s.tools.filter(t=>t.group.children.some(c=>c.isPointLight)).length,s.p.stock.cell];
  });
  assert.deepEqual(signal,[75,.88,1,0]);
  const heard=await run(()=>{
    const g=__noclip.game,s=g.growth,e=g.entity;
    e.active=true;e.pos.copy(g.player.pos);
    s.key({code:'Digit3'});
    return !!e.huntTarget;
  });
  assert.equal(heard,true);
  await wait(()=>__noclip.game.growth.p.stock.lure===0);
  await run(async()=>{
    const g=__noclip.game,s=g.growth;
    await s.abandon();await s.start(3,1996);
  });
  await press('2');
  await wait(()=>__noclip.game.growth.p.stock.lamp===0);
  const light=await run(()=>{
    const g=__noclip.game,s=g.growth,l=g.level,f=l.fixtures;
    const cells=[...f.emergency];
    const before=cells.every(i=>f.isLit(i));
    s.a.seconds+=13;s.hook('tick',.01);
    return [before,!f.emergency,cells.length];
  });
  assert.ok(light[0]&&light[1]&&light[2]>=4);
  console.log('장비 구매, 충전, 야광봉 복구, AI 유인, 정상등 판정과 만료 통과');
}finally{await done();}
