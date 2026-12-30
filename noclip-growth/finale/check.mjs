// NOCLIP 성장판 · 실제 격리 게임에서 승강기 선택·재생·중복 지급 방지
import {boot,collect} from '../qa/browser.mjs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const {page,run,open,wait,click,done}=await boot('?test&seed=314',1280,850);
try{
  await click('[data-action=lab]');
  await run(async()=>{
    const s=__noclip.game.growth;
    if(!s.v.test)throw Error('테스트 전용');
    await s.v.tx('fixture',p=>{
      p.progress.unlocked=3;p.archive=[0,1,2,3];p.finalContract=true;p.humanity=80;
    });
    await s.start(3,314);
  });
  await wait(()=>__noclip.game.mode==='playing');
  for(const pick of ['breaker','breaker','breaker','exit'])await run(collect,pick);
  await wait(()=>__noclip.game.growth.r?.outcome==='escape');
  const wallet=()=>{const p=__noclip.game.growth.p;return [p.cr,p.xp,p.tf,p.rd,p.paid.length,p.history.length]};
  const before=await run(wallet);
  await click('[data-tabid=finale]');
  await page.waitForTimeout(230);
  async function shot(name){
    if(process.argv.includes('--shot'))await page.screenshot({path:fileURLToPath(new URL('./'+name+'.jpg',import.meta.url)),quality:93});
  }
  await shot('choice');
  await click('[data-evolve=return]');
  await wait(()=>__noclip.game.growth.p.conclusions.length===1);
  assert.equal(await run(()=>__noclip.game.growth.p.conclusions[0].path),'hidden');
  await page.locator('[data-final=skip],[data-final=replay]').first().waitFor();
  if(await page.locator('[data-final=skip]').count())await click('[data-final=skip]');
  await page.waitForTimeout(220);
  await shot('recovered');
  await open();
  await click('[data-tabid=finale]');
  assert.equal(await page.locator('[data-evolve]').count(),0);
  assert.deepEqual(await run(wallet),before);
  await click('[data-final=lab]');
  await wait(()=>__noclip.game.growth.ui.page==='home');
  await click('[data-tabid=history]');
  await click('[data-previous-cut="0"]');
  await click('[data-final=lab]');
  assert.deepEqual(await run(wallet),before);
  assert.equal(await run(()=>__noclip.game.growth.elevator),null);
  console.log('최종 선택, 숨은 복구, 새로고침, 준비실, 이력 재생과 중복 정산 방지 통과');
} catch(e){console.log((await page.locator('body').innerText()).slice(-520));throw e;}
finally{await done();}
