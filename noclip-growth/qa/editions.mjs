// A real title-screen switch, a migrated profile and a legacy playthrough share one origin.
// Only this temporary browser context has the synthetic localStorage entries.
import assert from 'node:assert/strict';
import {boot} from './browser.mjs';
const {page,click,press,run,open,wait,done}=await boot('?classic',960,540);
const original=()=>['noclip.progress','noclip.recovery','noclip.settings'].map(key=>localStorage.getItem(key));
async function switchTo(classic,usingKey=false){
 await Promise.all([
   page.waitForURL(url=>url.searchParams.has('classic')===classic),
   usingKey?press('m'):click('#edition-switch'),
 ]);
 await wait(()=>window.__booted);
 assert.equal(await page.locator('[data-action=lab]').count(),classic?0:1);
}
try{
 assert.equal(await page.locator('[data-action=lab]').count(),0);
 await run(()=>{
   localStorage.setItem('noclip.progress',JSON.stringify({unlocked:3,best:{0:200},clears:{0:1},seen:{0:true,1:true,2:true,3:true}}));
   localStorage.setItem('noclip.recovery','[0,1]');
   localStorage.setItem('noclip.settings',JSON.stringify({sens:1,volume:.42,bright:1,captions:1}));
 });
 const base=await run(original);
 await switchTo(false,true);
 assert.equal(await run(()=>!!window.__noclip),false);
 await click('[data-action=tapes]');
 assert.match(await page.locator('[data-index="2"]').innerText(),/위협 없음/);
 await press('Escape');await click('[data-action=lab]');
 assert.match(await page.locator('#growth article').innerText(),/원본 2 \/ 4/);
 assert.equal(await page.locator('button[data-level="3"]:enabled').count(),1);
 assert.equal(await page.locator('button[data-tabid=online]').count(),1);
 await press('Escape');
 await switchTo(true);
 await click('[data-action=tapes]');
 assert.match(await page.locator('[data-index="2"]').innerText(),/역류/);
 assert.match(await page.locator('[data-index="3"]').innerText(),/두 번째 차단기/);
 await press('Escape');await switchTo(false,true);
 assert.deepEqual(await run(original),base);
 await open('?classic&test&seed=1996');
 await run(()=>{__noclip.game.progress.markSeen(1);__noclip.startGame(0);__noclip.recording.readTape()});
 assert.ok(await run(()=>localStorage.getItem('noclip.progress.test')&&localStorage.getItem('noclip.recovery.test')));
 assert.deepEqual(await run(original),base);
 await open('?test&seed=1996');
 const value=await run(async()=>{const s=__noclip.game.growth;await s.start(2,1996);
   return [s.v.test,s.p.archive,s.g.levelIndex,s.g.level.guardLight,s.g.entity.active,s.g.settings.volume];
 });
 assert.deepEqual(value,[true,[0,1],2,true,false,.42]);
 assert.deepEqual(await run(original),base);
 console.log('editions · title switch, classic rules, migration, test save boundary and growth pool passed');
}finally{await done()}
