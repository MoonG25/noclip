// NOCLIP 성장판 · 실제 브라우저 격리 프로필로 열 명의 선택/출발/복귀와 원본 복구 확인
import assert from 'node:assert/strict';
import {ids,roster} from './roster.js';
import {boot} from '../qa/browser.mjs';
if(!process.env.GAME){
  process.argv.push('--offline');
  process.env.PORT=String(11200+Math.floor(Math.random()*700));
  process.env.GAME='http://127.0.0.1:'+process.env.PORT+'/';
  await import('../server.mjs');
}
try {
  const {run,done,page,click,wait}=await boot('?test&seed=314',960,540);
  try {
    await click('[data-action=lab]');
    await run(async()=>{
      const s=__noclip.game.growth;
      await s.v.tx('cast',p=>{p.xp=9000;p.jobs.personal=[201]});
      s.ui.open('crew');
    });
    for(const key of ['silver','brass','linen','1984','uniform201']){
      const rev=await run(()=>__noclip.game.growth.p.wardrobe.rev);
      await click('[data-look="'+key+'"]');
      await page.waitForFunction(v=>__noclip.game.growth.p.wardrobe.rev>v,rev);
    }
    const rows=[];
    for(const id of [...ids,0]){
      if(id>201){
        await click('[data-crew="'+id+'"]');
        await page.waitForFunction(n=>__noclip.game.growth.p.survivor===n,id);
      }
      await run(async original=>{
        const s=__noclip.game.growth;
        if(original)await s.v.tx('raw',p=>p.risk.original=true);
        await s.start(0,314);
        if(s.ui.visible)throw Error(s.ui.root.innerText);
        s.g.player.flashOn=true;
      },id===0);
      await wait(()=>__noclip.game.mode==='playing'&&__noclip.player.hand.visible);
      const result=await run(()=>{
        const s=__noclip.game.growth,g=s.g;
        const out={id:s.a.survivor,m:g.player.mods,parts:g.player.hand.children.length,
          filter:document.getElementById('game').style.filter,ui:document.querySelectorAll('.crew-frame').length};
        return out;
      });
      if(id){
        assert.equal(result.id,id);
        assert.equal(result.ui,1);
        assert.equal(result.m.voice,roster[id].voice);
        assert.ok(result.parts>=4&&result.filter.includes('sepia'));
        for(const [k,m] of Object.entries(roster[id].mods))assert.equal(result.m[k],m);
      }else{
        assert.deepEqual([result.ui,result.parts,result.filter,result.m.noise,result.m.regen],[0,2,'',1,1]);
      }
      rows.push({id,voice:result.m.voice,meshes:result.parts});
      const count=await run(async()=>{
        const g=__noclip.game,s=g.growth;
        g.go('hold');await s.abandon();s.ui.open('crew');
        return g.player.hand.children.length;
      });
      assert.equal(count,2);
    }
    console.table(rows);
  }finally{await done()}
  process.exit(0);
}catch(error){console.error(error);process.exit(1)}
