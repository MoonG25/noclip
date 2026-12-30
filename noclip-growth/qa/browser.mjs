import {chromium} from 'playwright-core';
import {existsSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
export async function boot(query='?test&seed=1996',width=1280,height=720) {
 const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync(chrome)?chrome:undefined),args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-logging']});
 const page=await browser.newPage({viewport:{width,height}});
 const errors=[];
 page.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))});
 page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
 page.on('dialog',d=>d.accept());
 await page.route('https://fonts.**/*',r=>r.fulfill({body:'',contentType:'text/css'}));
 page.setDefaultTimeout(18000);
 const run=(fn,arg)=>page.evaluate(fn,arg),wait=fn=>page.waitForFunction(fn);
 const open=async(params=query)=>{
   await page.goto((process.env.GAME||'http://127.0.0.1:8914/')+params);
   await wait(()=>window.__booted);
 };
 const path=fileURLToPath(new URL('../shots/',import.meta.url));mkdirSync(path,{recursive:true});
 const shot=async name=>{await page.waitForTimeout(250);await page.screenshot({path:path+name+'.jpg',quality:90})};
 try{await open()}catch(e){await browser.close();throw e}
 return {page,browser,errors,run,wait,shot,open,click:q=>page.click(q),press:k=>page.keyboard.press(k),done:async()=>{await browser.close();assert.deepEqual(errors,[])}};
}
export function collect(type) {
 const g=window.__noclip.game, it=type==='exit'?g.level.exit:g.level.items.find(t=>t.type===type&&!t.taken);
 g.player.pos.set(it.x,0,it.z);g.player.yaw=0;g.update(.02);
 if(g.levelIndex===2&&type==='exit')return;
 if(!g.target||g.target!==it)throw Error('not in reach '+type+' '+g.target?.type);
 g.state.key('KeyE');
 if(g.mode==='reading')g.state.key('KeyE');
}
