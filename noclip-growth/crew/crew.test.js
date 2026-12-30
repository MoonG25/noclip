// NOCLIP 성장판 · 고유 특성과 단점, 개인 의뢰, 착용, 원본 복귀
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crew, roster, select, skins} from './index.js';
import {ids, wear} from './roster.js';
import * as economy from '../economy/index.js';
import {contracts, personalGoal} from '../contracts/index.js';

const profile=()=>({...economy.defaults(),...crew.defaults(),...contracts.defaults(),archive:[]});
test('201–210 · 합류 조건, 기본값과 원본 재생, 장비 적성, 고유 효과와 단점',()=>{
  const p=profile(),g={player:{stamina:.12,flashOn:false}},voices=new Set();
  assert.throws(()=>select(p,202));
  p.xp=8000;
  for(const id of ids){
    select(p,id);
    const c=roster[id],a={gear:{mods:[c.part]}},s={p,a,g};
    crew.setup(s,a);
    assert.equal(a.survivor,id);
    const m=economy.effects(p);
    crew.effects(s,m);
    voices.add(m.voice);
    for(const [k,v] of Object.entries(c.mods))assert.equal(m[k],v*(c.bonus?.[k]??1));
    for(const [k,v] of Object.entries(c.bonus??{}))
      assert.equal(m[k],k==='memory'?v:(c.mods[k]??1)*v);
    if(id===206)assert.equal(m.regen,1.5);
    if(id===210)assert.equal(m.exposure,1.27);
    const image={coverage:.25,rarity:1.8};
    crew.camera(s,image);
    if(id===201)assert.ok(image.coverage>.29);
    if(id===209)assert.ok(image.rarity>1.9);
    assert.ok(c.story&&c.clue&&personalGoal(id));
    const original=economy.effects(p);
    a.original=true;
    crew.effects(s,original);
    assert.deepEqual(original,economy.effects(p));
    crew.validate(p);
  }
  assert.equal(voices.size,10);
});
test('244·277–279 · 열 명의 실제 의뢰에서 각자의 복구 단서와 의상 획득',()=>{
  const p=profile(); p.xp=9000;
  assert.throws(()=>wear(p,'uniform201'));
  for(const id of ids) {
    select(p,id);
    const a={id:'cast-'+id,runId:'crew',level:({203:3,205:2,207:1})[id]??0,sprinted:id===202,
      have:3,seconds:206,noteCount:2,roomCount:4,seed:1996,snap:{battery:71}};
    p.jobs.selected='personal';
    crew.setup({p},a);
    contracts.setup({p},a);
    assert.equal(a.jobs.id,'personal');
    economy.init(p,a);
    for(let i=0;i<3;i++)economy.event(a,'room',i);
    for(let i=0;i<2;i++){
      economy.event(a,'photo',i,{visible:true,coverage:.2,distance:3});
      economy.event(a,'note',i);
    }
    economy.event(a,'escapeChase',3);
    economy.event(a,'observe','음원 추적');
    economy.event(a,'secret','blind');
    contracts.take({a},{type:'tape'});
    contracts.beforeSettle({},p,a,'escape');
    const r=economy.settle(p,a,'escape');
    crew.settled({},p,a,r);
    assert.equal(r.endingClue,roster[id].clue);
    wear(p,'uniform'+id);
    crew.validate(p);
  }
  assert.deepEqual(p.wardrobe.uniform,ids);
  assert.equal(skins(p).filter(o=>!o.owned).length,1);
  p.cosmetics.push('negative');
  for(const skin of skins(p).filter(o=>o.slot!=='uniform')){
    wear(p,skin.id);crew.validate(p);
    assert.equal(p.wardrobe[skin.slot],skin.id);
  }
  p.wardrobe.glove='falsified';
  assert.throws(()=>crew.validate(p));
});
test('204·205·207·208·209 · 안전한 풀룸에서 음원, 흔적 회수, 근접 단서',()=>{
  const p={pos:{x:0,z:0},yaw:0,sanity:.25};
  const a={survivor:204,echoCrew:{x:0,z:1}};
  const level={wrap:true,exit:{x:0,z:-4},items:[],lineOfSight:()=>true,wrapDelta:(x,z)=>({x,z}),
    grid:{distance:(x,z,u,v)=>Math.hypot(x-u,z-v)},xy:()=>[1,1],center:()=>({x:2,z:2})};
  const g={player:p,level,entity:{chasing:true,active:true,dist:3},recording:{ready:3,time:1},
    audio:{sfx:{click(){}}},hud:{message(){}}};
  const s={a,g,secret:1,save(){}};
  const lines=id=>{const out=[];a.survivor=id;crew.status(s,out);return out};
  assert.deepEqual(lines(204),[]);
  assert.match(lines(205)[0],/음원/);
  assert.match(lines(208)[0],/흔적/);
  crew.key(s,'KeyJ');crew.key(s,'KeyJ');
  assert.equal(p.sanity,.55);
  assert.match(lines(209).join(' '),/폐쇄 구획.*불안정/);
  level.wrap=false;a.level=1;g.entity.pos=level.exit;
  assert.match(lines(204)[0],/추적/);
  assert.match(lines(207)[0],/폐쇄/);
});
