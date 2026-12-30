// 성장판 · 네 레벨의 실제 가구 충돌체 및 이면 녹음 읽기·보존·정화
import assert from 'node:assert/strict';
import {boot} from '../qa/browser.mjs';
if(!process.env.GAME){
  process.argv.push('--offline');
  process.env.PORT=String(12400+Math.floor(Math.random()*750));
  process.env.GAME='http://127.0.0.1:'+process.env.PORT+'/';
  await import('../server.mjs');
}
try {
  const {run,wait,press,done,page}=await boot('?test&seed=1996',1100,630);
  try {
    for(let i=0;i<4;i++){
      const pos=await run(async level=>{
        const g=__noclip.game,s=g.growth;
        await s.v.tx('set:'+level,p=>{p.corruption=100;p.darkRecord=false});
        await s.start(level,1996);
        if(s.ui.visible)throw Error(s.ui.root.innerText);
        const q=s.annex,l=g.level;
        if(!q||l.hitsCollider(q.x,q.z,.32)||l.hitsCollider(q.door.x,q.door.z,.32))throw Error('blocked');
        g.player.pos.set(q.door.x,0,q.door.z);
        g.player.flashOn=true;
        g.player.yaw=q.yaw;g.player.pitch=-.07;
        return [q.cell,g.player.hand.children[1].scale.y,!!g.entity.active];
      },i);
      if(i===2)assert.equal(pos[2],false);
      assert.ok(pos[1]>1);
      await page.keyboard.down('w');
      await wait(()=>{const s=__noclip.game.growth,{x,z}=s.g.player.pos;return Math.hypot(x-s.annex.x,z-s.annex.z)<.57});
      await page.keyboard.up('w');
      await press('k');
      await wait(()=>__noclip.game.growth.p.darkRecord);
      const clean=await run(async()=>{
        const g=__noclip.game,s=g.growth;
        s.a.corruption=0;
        g.update(.03);
        const reset=[g.player.hand.children[1].scale.y,!s.annex,s.mutationStage];
        g.go('hold');await s.abandon();
        return reset;
      });
      assert.deepEqual(clean,[1,true,0]);
      console.log('314-B level',i,'cell',pos[0],'K, restore OK');
    }
  } finally {await done()}
  process.exit(0);
} catch(e){console.error(e);process.exit(1)}
