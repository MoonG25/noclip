import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export default async function verify({run,shot,out,press,page}){
  const expected=JSON.parse(fs.readFileSync('dist/version.json','utf8'));
  const result=await run(async()=>{
    const json=await (await fetch('/version.json',{cache:'no-store'})).json();
    const bundle=performance.getEntriesByType('resource').map(r=>new URL(r.name).pathname).filter(p=>p.startsWith('/static/'));
    const hash=async url=>{
      const response=await fetch(url,{cache:'no-store'});
      if(!response.ok)throw Error(url+' HTTP '+response.status);
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
    };
    g.progress.clears[3]=g.progress.clears[4]=1;
    g.progress.unlocked=3;
    g.menu.quick=false;
    tap('ArrowDown');tap('Enter');tap('ArrowRight');tap('ArrowRight');
    tick(12);
    const cover=document.querySelector('.tape.focus[data-index="5"] img');
    await cover.decode();
    const path=new URL(cover.src).pathname;
    const files={};
    for(const file of [json.js,json.css,path])files[file]=await hash(file);
    return {json,files,bundle,path,size:[cover.naturalWidth,cover.naturalHeight]};
  });
  console.log(result);
  assert.deepEqual(result.json,expected);
  assert.ok(result.bundle.includes(expected.js));
  assert.equal(result.path,'/assets/tape-castle-gate.jpg');
  assert.deepEqual(result.size,[1440,1920]);
  for(const [file,hash] of Object.entries(result.files))
    assert.equal(hash,createHash('sha256').update(fs.readFileSync('dist'+file)).digest('hex'),file);
  await shot('selected');
  await press('Enter');await press('Enter');
  await page.waitForFunction(()=>g.mode==='house',null,{polling:100});
  result.patrol=await run(()=>{
    tick(155);
    const {enemy:e,trace}=g.level;
    return {level:g.levelIndex,state:e.state,sight:e.los,discoveries:trace?.filter(t=>t[1]==='발견').length,pos:e.pos};
  });
  assert.equal(result.patrol.state,'순찰');
  assert.equal(result.patrol.discoveries,0);
  await shot('patrol');
  result.window=await run(()=>{
    n.startGame(5,7);
    aim(15.5,22);key('KeyW',true);key('ShiftLeft',true);tick(97);
    key('KeyW',false);key('ShiftLeft',false);tick();aim(28.7,22);tick(6);
    key('KeyC',true);tick(49);
    const l=g.level,e=l.enemy;
    if(e.los||l.trace.some(t=>t[1]==='발견'))throw Error('premature pursuit');
    key('KeyC',false);tick(11);
    return {p:p.pos,state:e.state,sight:e.los};
  });
  assert.equal(result.window.state,'추적');
  assert.equal(result.window.sight,true);
  await shot('seen');
  result.loss=await run(()=>{
    tick(55);
    const l=g.level,e=l.enemy;
    return {state:e.state,sight:e.los,sample:e.sample,stress:g.fx.stress,trace:l.trace.filter(t=>t[1]!=='발')};
  });
  assert.equal(result.loss.state,'수색');
  assert.equal(result.loss.sight,false);
  assert.equal(result.loss.sample,null);
  assert.equal(result.loss.stress,0);
  assert.ok(result.loss.trace.some(t=>t[1]==='시야 상실'));
  await shot('lost');
  fs.writeFileSync(out+'/release.json',JSON.stringify(result,null,2));
  console.log(result.patrol,result.window,result.loss);
}
