import {boot} from './browser.mjs';
import assert from 'node:assert/strict';
const {page,run,wait,shot,press,click,done}=await boot('',1366,768);
try{
 await shot('title');
 await click('[data-action=settings]');await click('[data-tab=audio]');
 await click('[data-setting=captions]:visible');await press('Escape');
 await click('[data-action=lab]');
 for(const [width,height] of [[960,540],[1280,720],[1920,1080]]){
  await page.setViewportSize({width,height});
  const keys=await page.locator('#growth nav button').evaluateAll(nodes=>nodes.map(n=>n.dataset.tabid));
  for(const id of keys){
    await click('[data-tabid="'+id+'"]');
    const issue=await run(()=>{const a=document.querySelector('#growth article'),d=document.querySelector('#growth .deck');return [a.scrollWidth-a.clientWidth,d.scrollHeight-d.clientHeight]});
    assert.ok(issue[0]<=4&&issue[1]<=4,'overflow '+width+' '+id+' '+issue);
  }
 }
 await click('[data-tabid=home]');await click('[data-do=start]');await press('Enter');await page.waitForSelector('#hud:visible');
 await page.waitForTimeout(700);
 const check=()=>({locked:document.pointerLockElement?.id||'fallback',hud:document.querySelector('#hud').className});
 const before=await run(check);
 await press('Escape');await page.waitForSelector('#screen-pause:visible');
 await click('#btn-resume');await page.waitForTimeout(450);
 const after=await run(check);
 console.log('Pointer lock',before,after);
 assert.notEqual(before.locked,'fallback');assert.equal(after.locked,before.locked);
 await press('f');await press('v');await press('Escape');await click('#btn-quit');await page.waitForSelector('#screen-title:visible');
 await page.reload();await wait(()=>window.__booted);
 assert.equal(await run(()=>JSON.parse(localStorage.getItem('noclip.growth.settings')).captions),1);
 console.log('normal desktop smoke passed');
}finally{await done()}
