// NOCLIP 성장판 · 로컬 브라우저 전용 검증. 별도 테스트 프로필만 사용한다.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { boot } from '../qa/browser.mjs';
const {run,click,page,wait,done}=await boot();
try {
  await click('[data-action=lab]');
  await run(async()=>{
    const s=__noclip.game.growth;
    if(!s.v.test)throw Error('테스트 환경 전용');
    await s.v.tx('fixture',p=>{p.cr=300;p.archive=[0,2];p.achievements=['firstInvestigation'];});
    s.ui.open('bench');
  });
  await click('[data-buy=range]');
  await wait(()=>__noclip.game.growth.p.upgrades.range===1);
  assert.match(await page.locator('#growth article').innerText(),/24\.7 m/);
  await click('[data-work=stock]');
  await click('[data-work=stock]');
  await click('[data-work=camera]');
  await click('[data-work=left]');
  await click('[data-work=right]');
  await click('[data-buy=hearing]');
  await wait(()=>__noclip.game.growth.p.upgrades.hearing===1);
  await page.waitForTimeout(250);
  if(process.argv.includes('--shot'))await page.screenshot({path:fileURLToPath(new URL('./camera.jpg',import.meta.url)),quality:92});
  await click('[data-tabid=shelf]');
  assert.equal(await page.locator('[data-work^="tape-"]').count(),2);
  await click('[data-work=tape-0]');
  await click('[data-work=skip]');
  assert.match(await page.locator('[data-transcript]').innerText(),/314/);
  await click('[data-work=stop]');
  await click('[data-tabid=trophies]');
  assert.match(await page.locator('#growth article').innerText(),/첫 조사 완료/);
  await click('[data-tabid=archive]');
  assert.equal(await run(()=>__noclip.game.growth.workshop.display),null);
  console.log('L284, L287–289 · 장비 교체, 테이프 재생, 진열 검증 통과');
} finally {await done();}
