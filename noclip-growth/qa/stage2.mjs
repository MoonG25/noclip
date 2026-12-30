import {boot} from './browser.mjs';
import assert from 'node:assert/strict';
const {run,wait,done,click,shot,press,page}=await boot();
try{
 await press('Enter');await wait(()=>__noclip.game.growth.ui.visible);
 await run(async()=>{const s=__noclip.game.growth;await s.v.tx('qa',p=>{p.cr=950;p.xp=800;p.archive=[0,2]});s.ui.open('home')});
 await shot('02-ready');
 if(await page.locator('[data-lab]').count()){
   await click('[data-lab]');await page.waitForSelector('#growth-lab canvas');await page.waitForTimeout(650);
   await shot('02-lab');
   await page.keyboard.down('w');await page.waitForTimeout(420);await page.keyboard.up('w');
   await press('Escape');await wait(()=>__noclip.game.growth.ui.visible);
 }
 await click('[data-tabid=bench]');await click('[data-work=camera]');await click('[data-work=left]');await shot('02-camera');
 for(const k of ['archive','shelf','trophies','contracts','identity','shop']){
   await click('[data-tabid='+k+']');
   assert.ok((await page.locator('#growth article').innerText()).length>4);
 }
 await page.locator('[data-buy=noise]').focus();await press('Enter');await wait(()=>__noclip.game.growth.p.upgrades.noise===1);
 await click('[data-tabid=skills]');
 await click('[data-skill=learn][data-index="182"]');await click('[data-skill=wear][data-index="182"]');
 await wait(()=>__noclip.game.growth.p.skills.equipped.includes(182));await shot('02-skills');
 await click('[data-do=start]');await wait(()=>__noclip.game.mode==='playing');await press('q');
 await wait(()=>__noclip.game.player.mods.noise<.3);await page.waitForTimeout(1300);await shot('02-silence');
 await run(()=>{const n=__noclip;n.entity.active=n.entity.mesh.visible=true;n.caught(2)});
 await press('r');await wait(()=>__noclip.game.mode==='playing'&&__noclip.game.growth.a.skills.uses[182]===undefined);
 assert.equal(await run(()=>__noclip.game.player.mods.noise),.97);
 await press('Escape');await click('#btn-quit');await wait(()=>__noclip.game.mode==='title');
 await click('[data-action=lab]');await click('[data-tabid=skills]');await page.locator('#growth article details summary').first().click();
 await click('[data-skill=reset]');await wait(()=>!__noclip.game.growth.p.skills.owned.length);
 assert.equal(await run(()=>__noclip.game.growth.p.cr),850);
 console.log('stage2 ok');
} catch(err){console.log((await page.locator('body').innerText()).slice(-650));throw err}finally{await done()}
