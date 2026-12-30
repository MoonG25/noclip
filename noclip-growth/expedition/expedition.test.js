// 제4채널 · 회차 전용 유닛 테스트. 저장은 메모리에서 왕복한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {expedition,safe} from './index.js';
import {cards,draw,createRun,choose,modify,camera,settled,beforeSettle} from './rules.js';
import {effects,defaults} from '../economy/index.js';
import {Grid} from '../../src/world/grid.js';
import {Group} from 'three';
import {installStation,nearStation,releaseStation} from './station.js';
const make=(seed=1996,level=0)=>({runId:'960314',risk:100,seconds:10,distance:0,events:[],seed,level});
const profile=()=>({...defaults(),...expedition.defaults(),expeditionMode:'endless',history:[]});
function scene(){
  const p=profile(),a=make();
  const player={flashlight:{battery:100,charge(n){this.battery=Math.min(100,this.battery+n)}},
    get battery(){return this.flashlight.battery},sanity:.9,pos:{x:2,z:2},stamina:1,crouch:0};
  const g={player,entity:{active:false},recording:{},level:{cellAt:()=>[0,0],rooms:[],layout:{spawn:0},grid:{cellAt:()=>0}}};
  createRun(a,p);
  return {a,p,g,speed:1};
}
test('226–228,232 deterministic candidates, safe entry, save, protected rerolls, rarity',()=>{
  const tiers=new Set(),s=scene(),p=s.g.player;
  assert.ok(safe(s));s.g.entity.chasing=true;assert.ok(!safe(s));
  for(let i=0;i<500;i++){
    const a=make(i),r=createRun(a,s.p);
    assert.deepEqual(createRun(make(i),s.p).candidates,r.candidates);
    assert.equal(new Set(r.candidates).size,3);
    for(const k of r.candidates)tiers.add(cards[k][0]);
    assert.ok(choose(a,p,'reroll'));
    const restored=JSON.parse(JSON.stringify(a));
    expedition.validate({...s.p,active:restored});
    assert.deepEqual(draw(restored.expedition),r.candidates);
    assert.ok(choose(restored,p,'reroll'));
    assert.equal(choose(restored,p,'reroll'),false);
    restored.expedition.rerolls=10;
    assert.throws(()=>expedition.validate({...s.p,active:restored}));
    assert.ok(choose(a,p,'pick',r.candidates[0]));
    assert.equal(choose(a,p,'pick',r.candidates[0]),false);
    a.have=1;assert.ok(choose(a,p,'pick',r.candidates[0]));
    assert.equal(r.perks.length,2);
  }
  assert.equal(tiers.size,4);
});
test('229–231,237,239 distinct builds, cost and evolution',()=>{
  const s=scene(),r=s.a.expedition,p=s.g.player,base=()=>effects(s.p);
  r.perks=['felt'];r.candidates=['knee','cell','pace'];p.crouch=1;
  assert.ok(choose(s.a,p,'pick','knee'));
  assert.deepEqual(r.links,['무음 보행']);
  const m=base();modify(s,m);assert.equal(m.recover,1.8);assert.ok(m.noise<.8);
  r.perks=['curse'];r.style=1;const fast=base();modify(s,fast);
  assert.ok(fast.sprint>1.25&&fast.noise>1.3);
  r.style=2;s.a.events=Array(3).fill({type:'room'});const explorer=base();modify(s,explorer);
  assert.equal(explorer.memory,2);
  r.style=3;const d={distance:3,coverage:.25,rarity:1};camera(s,d);assert.equal(d.coverage,.35);
  assert.equal(new Set(Array.from({length:80},(_,i)=>createRun(make(i),s.p).trait)).size,4);
  s.a.original=true;const raw=base();modify(s,raw);assert.deepEqual(raw,base());
});
test('233–238 payments, branches, repair and observed traits expire',()=>{
  const s=scene(),a=s.a,p=s.g.player;
  assert.ok(choose(a,p,'trade','battery'));assert.equal(p.battery,70);
  assert.equal(choose(a,p,'trade','sanity'),false);
  assert.ok(choose(a,p,'branch','deep'));assert.equal(p.battery,50);
  assert.equal(choose(a,p,'branch','safe'),false);
  assert.equal(choose(a,p,'service','focus'),false);
  a.have=2;
  assert.ok(choose(a,p,'service','focus'));assert.equal(p.battery,85);
  assert.equal(choose(a,p,'service','power'),false);
  beforeSettle(s,s.p,a,'escape');assert.equal(a.fixedCR,undefined);
  assert.equal(choose(a,p,'extract'),false);
  a.events.push({type:'photo',data:{subject:'hound'}});
  assert.ok(choose(a,p,'extract'));
  const m=effects(s.p);modify(s,m);assert.equal(m.hearing,3);
  a.seconds+=36;const later=effects(s.p);modify(s,later);assert.equal(later.hearing,0);
  beforeSettle(s,s.p,a,'death');assert.equal(a.fixedCR,undefined);
  beforeSettle(s,s.p,a,'escape');assert.equal(a.fixedCR,180);
  beforeSettle(s,s.p,a,'escape');assert.equal(a.fixedCR,180);
});
test('231,235 ceiling station is reachable, repeatable from a seed and disposed',()=>{
  const s=scene(),grid=new Grid({W:12,H:1,cell:4,doorW:1.8});
  for(let i=0;i<11;i++)grid.setEdge(i,0,0);
  const l=Object.assign(s.g.level,{grid,spawnDist:grid.distances(0),items:[],hitsCollider:()=>false,root:new Group(),
    exit:{x:46,z:2},wallH:3,lineOfSight:()=>true});
  installStation(s);
  assert.equal(l.root.children.length,1);
  const q=s.station.pos;
  assert.ok(q.x>15&&!nearStation(s));
  s.g.player.pos=q;assert.ok(nearStation(s));
  releaseStation(s);assert.equal(l.root.children.length,0);
  installStation(s);assert.deepEqual(s.station.pos,q);releaseStation(s);
});
test('227,240 100 floors, pool safety, mode exit, death/retry and permanent state',()=>{
  const s=scene(),p=s.p,snapshot=JSON.stringify(p);
  let chain;
  for(let i=0;i<100;i++){
    const a=make(i,i%4),r=createRun(a,p,chain);
    assert.equal(r.depth,i+1);
    if(i===0)assert.ok(choose(a,s.g.player,'reroll'));
    assert.equal(r.rerolls,1);assert.ok(a.risk<=180);
    s.a=a;s.speed=1;modify(s,effects(p));
    assert.ok(s.speed<=1.24);if(a.level===2)assert.equal(s.speed,1);
    assert.ok(choose(a,s.g.player,'pick',r.candidates[0]));
    assert.ok(r.perks.length<=6);
    const output={outcome:'escape',seed:a.seed,runId:a.runId};
    settled(s,p,a,output);
    expedition.validate({...p,history:[output]});
    chain=JSON.parse(JSON.stringify(output));
  }
  const retry=make();assert.equal(createRun(retry,p,{...chain,outcome:'death'}).depth,1);
  assert.equal(createRun({...make(),runId:'new'},p,chain).perks.length,0);
  assert.equal(createRun(make(),{...p,expeditionMode:'off'}),undefined);
  assert.equal(JSON.stringify(p),snapshot);
});
