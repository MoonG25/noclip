// 성장판 대장 · 임시 프로필의 실제 전환, 저장·복구, 재생 검증
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {boot,collect} from '../qa/browser.mjs';
const {page,open,run,click,wait,done}=await boot('?test&seed=42',1480,930);
try {
  await click('[data-action=lab]');
  await run(async()=>{
    const s=__noclip.game.growth;
    if(!s.v.test)throw Error('테스트 환경 필요');
    await s.v.tx('fixture',p=>{p.progress.unlocked=3;p.research=1;});
  });
  for(const index of [0,1,3]){
    await run(i=>__noclip.game.growth.start(i,42),index);
    await wait(()=>__noclip.game.mode==='playing');
    await run(collect,'tape');
    await run(()=>{
      const g=__noclip.game,p=g.player,e=g.entity;
      e.active=e.mesh.visible=true;
      e.pos.copy(p.pos);e.pos.z-=1.55;p.pitch=0;p.yaw=0;
      e.dist=1.55;e.los=true;
      g.growth.tick(.016);
      g.go('caught',1);
    });
    await wait(()=>__noclip.game.growth.r);
  }
  await open();
  await wait(()=>__noclip.game.growth.r);
  await click('[data-tabid=collection]');
  const saved=await run(()=>__noclip.game.growth.p.collection);
  assert.equal(saved.actors.length,3);
  assert.equal(saved.variants.length,3);
  assert.equal(saved.deaths.length,3);
  assert.match(await page.locator('#growth article').innerText(),/갈퀴 하운드/);
  await page.waitForTimeout(300);
  if(process.argv.includes('--shot'))await page.screenshot({path:fileURLToPath(new URL('./codex.jpg',import.meta.url)),quality:91});
  await click('[data-codex=stats]');
  assert.match(await page.locator('#growth article').innerText(),/소실된 마지막 프레임/);
  await click('[data-codex=people]');
  assert.match(await page.locator('#growth article').innerText(),/녹음 기사/);
  await click('[data-codex=awards]');
  await click('[data-designation="1"]');
  await wait(()=>__noclip.game.growth.p.title!=='촬영기사');
  await click('[data-tabid=identity]');
  assert.ok((await page.locator('#growth article').innerText()).includes(saved.titles[1]));
  await click('[data-tabid=risk]');
  await click('[data-risk=DREAD]');
  await wait(()=>__noclip.game.growth.p.risk.difficulty==='DREAD');
  await run(()=>__noclip.game.growth.start(2,42));
  await wait(()=>__noclip.game.mode==='playing');
  await run(collect,'exit');
  await wait(()=>__noclip.game.growth.r?.outcome==='escape');
  await click('[data-tabid=shelf]');
  await click('[data-work=tape-4]');
  await click('[data-work=skip]');
  assert.match(await page.locator('[data-transcript]').innerText(),/네 사람의 이름/);
  console.log('도감 세 개체와 희귀 변종, 소실별 누적, 실종자, 칭호, 고난도 VHS 재생 통과');
} catch(e) {console.log((await page.locator('body').innerText()).slice(-520));throw e;}
finally { await done(); }
