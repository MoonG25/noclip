// Keep the guards in scale-browser, but never fall back to a desktop browser or real input.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const { RUN, SOURCE_ROOT, LIVE, PROOF: out = '.boot-test/proof' } = process.env;
assert.match(RUN, /^stealth-(cover|shelf|perf|play|memory|film|live|duel)$/);
const shell = process.env.HEADLESS_SHELL || chromium.executablePath().replace(/chromium-(\d+).*$/, 'chromium_headless_shell-$1/chrome-headless-shell-win64/chrome-headless-shell.exe');
assert.match(path.basename(shell), /^chrome-headless-shell(?:\.exe)?$/i);
fs.mkdirSync(out,{recursive:true});
const three = fileURLToPath(new URL('../', import.meta.resolve('three')));
const origin = LIVE ? 'https://noclip1996.vercel.app' : 'http://127.0.0.1:8871';
const b=await chromium.launch({executablePath:shell,headless:true,args:[
  '--mute-audio','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader',
  '--disable-logging','--autoplay-policy=no-user-gesture-required',
]});
try {
  const page=await b.newPage({viewport:{width:1280,height:720}});
  const errors=[], guards=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  page.on('console',e=>{if(e.type()==='error'){console.log(e.text().slice(0,250));if(e.text().includes('Shader Error'))errors.push('shader')}});
  await page.addInitScript(()=>{
    window.guard={lock:0,mouse:0};
    Object.defineProperty(Element.prototype,'requestPointerLock',{value(){
      guard.lock++;
      return Promise.reject(Error('blocked'));
    }});
    for(const type of ['mousemove','pointermove','pointerdown','mousedown','mouseup','pointerup','click','pointerlockchange'])
      window.addEventListener(type,()=>guard.mouse++,true);
    window.requestAnimationFrame=()=>1;
  });
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin && LIVE) return r.continue();
    if(u.hostname.startsWith('fonts.'))return r.fulfill({body:'',contentType:'text/css'});
    if(u.hostname==='cdn.jsdelivr.net')return r.fulfill({path:path.join(three,u.pathname.split('0.160.0/')[1])});
    if(u.origin!==origin)return r.abort();
    const dir=RUN==='stealth-live' ? 'dist' : SOURCE_ROOT && u.pathname.startsWith('/src/') ? SOURCE_ROOT : '.';
    return r.fulfill({path:path.join(dir,u.pathname.slice(1)||'index.html')});
  });
  const run=(fn,data)=>page.evaluate(fn,data);
  const check=async()=>{
    const guard=await run(()=>window.guard);
    guards.push(guard);
    assert.deepEqual(guard,{lock:0,mouse:0});
    assert.deepEqual(errors,[]);
  };
  const boot=async(seed=7)=>{
    if(page.url()!=='about:blank')await check();
    await page.goto(origin+'/?test&level=5&seed='+seed);
    await page.waitForFunction(()=>window.__booted,null,{polling:100,timeout:30000});
    await run(()=>{
      const n=window.__noclip,g=n.game,p=n.player;
      const look=(x,y)=>{
        const k=.0022*g.settings.sens;
        p.look(Math.round(x/k),Math.round(y/k),k);
      };
      Object.assign(window,{n,g,p,look,
        aim:(x,z,y=1.62)=>look(p.yaw-Math.atan2(p.pos.x-x,p.pos.z-z),p.pitch-Math.atan2(y-1.62,Math.hypot(p.pos.x-x,p.pos.z-z))),
        tick:(count=1)=>{for(let i=0;i<count;i++)g.update(1/60)},
        key:(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true})),
        tap:code=>{key(code,true);key(code,false)},
      });
    });
  };
  const press=code=>run(k=>tap(k),code==='Shift'?'ShiftLeft':code);
  const shot=async name=>{
    await run(()=>n.render());
    await page.screenshot({path:out+'/'+name+'.jpg',quality:91});
  };
  await boot();
  const {default:play}=await import('./'+RUN+'.mjs');
  await play({run,press,boot,shot,page,out});
  await check();
  console.log('input guards',guards);
  fs.writeFileSync(out+'/guard-'+RUN+'.json',JSON.stringify(guards));
} finally { await b.close(); }
