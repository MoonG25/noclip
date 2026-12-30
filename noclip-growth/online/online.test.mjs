// NOCLIP Growth · 일회성 루프백 서버와 가상 프로필만 사용한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync,existsSync,unlinkSync,rmdirSync,readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAPI } from './server.mjs';
import { pack } from '../vault/schema.js';
import { generateLayout } from '../../src/world/layout.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { RNG } from '../../src/core/rng.js';
import { chromium } from 'playwright-core';

async function launch(t) {
  const dir=mkdtempSync(join(tmpdir(),'noclip-qa-'));
  let now=Date.now(), handler=createAPI(dir,()=>now);
  const server=createServer((req,res)=>{
    if (req.url.startsWith('/api/')) return handler(req,res);
    if (/^\/(client|schema|profiles|index)\.js$/.test(req.url)) {
      res.setHeader('Content-Type','text/javascript');
      return res.end(readFileSync(new URL(req.url==='/client.js'?'./client.js':'../vault'+req.url,import.meta.url)));
    }
    res.setHeader('Content-Type','text/html');res.end('<main></main>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    const file=join(dir,'growth-service.json');
    if(existsSync(file)) unlinkSync(file);
    rmdirSync(dir);
  });
  const url='http://127.0.0.1:'+server.address().port;
  const request=async(path,data={},token='',status=200)=>{
    const response=await fetch(url+'/api/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)});
    const obj=await response.json();
    assert.equal(response.status,status,path+' '+(obj.error||''));
    return obj;
  };
  return {url,request,tick:ms=>now+=ms,restart:()=>{handler=createAPI(dir,()=>now);}};
}
const profile=cr=>pack({cr,tf:0,rd:0,xp:50,progress:{unlocked:0,best:{},seen:{},clears:{}},active:null,history:[],archive:[]});
test('M300-302,309 · 두 계정, 재동기화, 공개 범위와 서버 경로 검증',async t=>{
  const {request:r,tick,restart}=await launch(t);
  const credentials={name:'QA1',password:'local-qa-1'};
  const a=await r('register',credentials), b=await r('register',{name:'QA2',password:'local-qa-2'});
  await r('login',{...credentials,password:'wrong-key'},'',401);
  await r('cloud',{},'',401);
  const save={op:'qa-save-01',base:0,save:profile(100)};
  await r('save',save,a.token);
  assert.equal((await r('save',save,a.token)).revision,1);
  assert.equal((await r('cloud',{name:a.me},b.token)).save,null);
  await r('save',{...save,op:'qa-save-02'},a.token,409);
  await r('save',{...save,op:'qa-save-03',base:1,save:profile(-1)},a.token,400);
  await r('save',{...save,op:'qa-save-04',base:1,save:profile(8)},a.token);
  const cloud=await r('cloud',{},a.token);
  assert.equal(cloud.save.profile.cr,8);
  assert.equal(cloud.previous.profile.cr,100);
  const run={level:0,seed:42,risk:100,original:false,attempt:'test-seed-42',source:'live'};
  for (const flag of ['imported','test']) await r('start',{...run,[flag]:true},a.token,400);
  await r('start',{...run,flags:['elite']},a.token,400);
  const start=await r('start',run,a.token);
  const layout=generateLayout(LEVELS[0],new RNG(42),42);
  const g=layout.grid, c=layout.spawn;
  const d=[0,1,2,3].find(i=>g.edge(c,i)!==1),n=g.neighbor(c,d);
  const trace=Array.from({length:11},(_,i)=>[i/5,g.centerX(c)+(g.centerX(n)-g.centerX(c))*i/10,g.centerZ(c)+(g.centerZ(n)-g.centerZ(c))*i/10,0]);
  const end={...start,attempt:run.attempt,trace,outcome:'death',score:999999};
  await r('finish',end,b.token,400);
  await r('finish',end,a.token,400);
  tick(2500);
  await r('finish',{...end,outcome:'escape'},a.token,400);
  assert.equal((await r('finish',end,a.token)).score,10);
  assert.equal((await r('finish',end,a.token)).score,10);
  const filter={...run,season:a.season,sort:'score'};
  const rows=async(p={})=>(await r('ranks',{...filter,...p},b.token)).rows;
  assert.equal((await rows()).length,0);
  await r('scope',{scope:'friends'},a.token);
  await r('accept',{name:a.me},b.token,400);
  await r('request',{name:b.me},a.token);
  await r('accept',{name:a.me},b.token);
  assert.equal((await rows({friends:true}))[0].name,a.me);
  assert.equal((await rows({sort:'survival'}))[0].value,2);
  assert.equal((await rows({difficulty:'EXPLORER',flags:['elite']})).length,0);
  assert.equal((await rows({mode:'normal'})).length,0);
  for (const p of [{sort:'time'},{level:1},{risk:80},{original:true},{season:'1996-10'}]) assert.equal((await rows(p)).length,0);
  await r('remove',{name:b.me},a.token);
  assert.equal((await rows()).length,0);
  await r('scope',{scope:'public'},a.token);
  assert.equal((await rows()).length,1);
  // 같은 시드의 수영장에서는 실제 래핑 격자를 따라 출구까지 간 기록만 시간 순위에 들어간다.
  const poolRun={...run,level:2,attempt:'qa-pool-0042',original:true};
  const poolTicket=await r('start',poolRun,b.token);
  const pool=generateLayout(LEVELS[2],new RNG(run.seed),run.seed), pg=pool.grid;
  const path=pg.findPath(pool.spawn,pool.exitFace>>2,null,[]).reverse();
  let last=pool.spawn;
  const steps=[];
  for (const cell of path) {
    const x=pg.centerX(last), z=pg.centerZ(last);
    const dx=pg.deltaX(pg.centerX(cell)-x), dz=pg.deltaZ(pg.centerZ(cell)-z);
    for(let step=1;step<=10;step++) {
      const pos={x:x+dx*step/10,z:z+dz*step/10};
      pg.wrapPosition(pos);
      steps.push([(steps.length+1)/5,pos.x,pos.z,0]);
    }
    last=cell;
  }
  const dir=pool.exitFace&3;
  steps.push([(steps.length+1)/5,pg.centerX(last)+[.6,-.6,0,0][dir],pg.centerZ(last)+[0,0,.6,-.6][dir],0]);
  const poolEnd={...poolTicket,attempt:poolRun.attempt,trace:steps,outcome:'escape'};
  tick(steps.length*200);
  await r('finish',{...poolEnd,outcome:'death'},b.token,400);
  await r('finish',poolEnd,b.token);
  const best=await rows({level:2,sort:'time',original:true});
  assert.equal(best[0].value,steps.length/5);
  assert.equal(best[0].name,b.me);
  restart();
  const login=await r('login',credentials);
  assert.equal((await r('cloud',{},login.token)).save.profile.cr,8);
  await r('logout',{},login.token);
  await r('cloud',{},login.token,401);
});
test('M300 · 실제 브라우저의 동기화, 오프라인, 충돌 비교와 백업 복원',async t=>{
  const {url}=await launch(t);
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser=await chromium.launch({executablePath:process.env.CHROME||(existsSync(chrome)?chrome:undefined)});
  t.after(()=>browser.close());
  const setup=async mode=>{
    const page=await browser.newPage();
    page.setDefaultTimeout(12000);
    page.on('dialog',d=>d.accept());
    await page.goto(url);
    await page.evaluate(async defaults=>{
      const {openVault}=await import('./index.js');
      const {onlineView,bindOnline,sync}=await import('./client.js');
      const v=window.v=await openVault({defaults:()=>defaults,test:true});
      const main=document.querySelector('main');
      function draw(){main.innerHTML=onlineView(v);bindOnline(main,v,draw);}
      window.resync=async()=>{await sync(v);draw();};
      draw();
    },profile(100).profile);
    await page.fill('[name=user]','tester');
    await page.fill('[name=secret]','test-only-314');
    await page.click('[data-online='+mode+']');
    await page.click('[data-online=cloud]');
    await page.click('[data-online=save]');
    await page.waitForSelector('[data-online=sync]');
    return page;
  };
  const a=await setup('register');
  await a.context().setOffline(true);
  await a.evaluate(async()=>{await v.tx('earn',p=>p.cr+=50);await resync();});
  await a.getByText('동기화 대기',{exact:false}).waitFor();
  await a.context().setOffline(false);
  await a.evaluate(()=>resync());
  await a.getByText('동기화 완료',{exact:false}).waitFor();
  await setup('login');
  await a.evaluate(async()=>{await v.tx('earn2',p=>p.cr+=50);await resync();});
  await a.getByText('다른 사본 발견',{exact:false}).waitFor();
  await a.click('[data-online=cloud]');
  await a.click('[data-online=load]');
  await a.getByText('복구 완료',{exact:false}).waitFor();
  assert.deepEqual(await a.evaluate(async()=>[v.p.cr,(await v.backup('undo')).profile.cr]),[100,200]);
});
