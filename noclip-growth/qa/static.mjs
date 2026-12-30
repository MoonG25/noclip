// Verify the file:// artifact, using an empty browser profile with network disabled.
import {chromium} from 'playwright-core';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync(chrome)?chrome:undefined)});
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message.slice(0,180)));
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,160))});
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,220))});
 const url=new URL('../.stage/NOCLIP-Ch04.html',import.meta.url);
 await page.goto(url.href);
 await page.waitForFunction(()=>window.__booted,{},{timeout:15000});
 await page.click('[data-action=lab]');
 assert.equal(await page.locator('[data-online]').count(),0);
 await page.click('[data-do=start]');await page.keyboard.press('Enter');
 await page.waitForSelector('#hud:visible');
 await page.keyboard.down('w');await page.waitForTimeout(1200);await page.keyboard.up('w');
 await page.keyboard.press('Escape');await page.waitForSelector('#screen-pause:visible');
 await page.reload();await page.click('[data-do=resume]');
 await page.waitForSelector('#hud:visible');
 assert.deepEqual(errors,[]);
 console.log('offline HTML · local launch, play, pause, recovery · no HTTP requests');
}finally{await browser.close()}
