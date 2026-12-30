// NOCLIP 성장판 전용 · G의 가격, 상한, 조합, 소모품과 실제 3D 물체 수명
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import {gear} from './index.js';
import {edit,modify,setup,slots,validate,photograph,catalog} from './catalog.js';
import * as economy from '../economy/index.js';

function prep(){
 const p={...economy.defaults(),...gear.defaults(),cr:10000};
 const action=(cmd,id)=>edit(p,cmd,id,p.gear.rev);
 return {p,buy:id=>action('buy',id),wear:id=>action('wear',id)};
}
test('211–213 · 221–225 구입, 조합, 출발과 해제',()=>{
 const {p,buy,wear}=prep();
 assert.equal(slots(p),2);
 assert.throws(()=>wear('shoe'));
 const score=()=>{
   const d={distance:4,coverage:.03,rarity:1,visible:true};photograph(p.gear,d,100);return economy.photoValue(d);
 };
 const base=score();
 for(const id of ['long','wide','eco','lens','signal','film','pack','shoe','phones','compass','vhs']){
   const {rev}=p.gear;
   buy(id);wear(id);
   assert.throws(()=>edit(p,'buy',id,rev));
   const m=economy.effects(p);
   modify(p.gear,m);
   if(id==='long')assert.ok(m.range>1&&m.cone<1&&m.battery<1);
   if(id==='wide')assert.ok(m.range<1&&m.cone>1&&m.battery<1);
   if(id==='eco')assert.ok(m.range<1&&m.battery>1);
   if(id==='shoe')assert.ok(m.noise<1);
   if(catalog[id][2]==='mods')assert.ok(score()>base);
 }
 assert.deepEqual(p.gear.mods,['film','pack']);
 assert.throws(()=>{const bad=structuredClone(p);bad.gear.mods.push('lens');validate(bad);});
 const a={level:2,seed:123}, b={...a};
 setup({p},a);setup({p},b);
 assert.deepEqual(a,b);
 const m=economy.effects(p);modify(a.gear,m);
 assert.ok(m.walk!==1||m.drain!==1);
 const clean={original:true};setup({p},clean);
 assert.deepEqual(clean.gear.mods,[]);
 assert.equal(clean.gear.torch,'stock');
 buy('lure');wear('lure');buy('stick');assert.throws(()=>wear('stick'));
 p.upgrades.slots=1;wear('stick');setup({p},a);
 assert.deepEqual(a.gear.pack,[null,null,'stick']);
});
function session(pack,level=0){
 const {p,buy,wear}=prep();p.upgrades.slots=2;
 if(!pack.includes('cell'))wear('cell');
 for(const id of pack){buy(id);if(id!=='cell')wear(id);}
 const a={level,seed:42,events:[],seconds:0};
 setup({p},a);
 const player={yaw:0,pos:{x:8,z:8},battery:100,flashlight:{charge:v=>player.battery+=v}};
 const heard=[];
 const lv={root:new Group(),grid:{distance:(x,z,u,v)=>Math.hypot(x-u,z-v),index:(x,y)=>10*x+y,inBounds:()=>true},items:[],
   fixtures:{},exit:{x:6,z:7},lineOfSight:()=>true,cellAt:()=>[2,2],groundAt:()=>0,isWaterAt:()=>false,
   hitsCollider:()=>false,xy:()=>[0,0],center:()=>({x:10,z:9}),wrapDelta:(x,z)=>({x,z})};
 const s={p,a,secret:12,g:{player,level:lv,entity:{active:true,hear:(...args)=>heard.push(args),pos:{x:2,z:3}},
   hud:{message(){}},audio:{cue(){},sfx:{click(){},pickup(){}}},camera:new Group()},
   save(change){change?.(p);p.active=structuredClone(a);validate(p);},hook(){}};
 gear.begin(s,false);
 return {s,p,a,player,lv,heard,key:code=>gear.key(s,code)};
}
test('214–217 · 유효한 위치, 1회 차감, AI 소음, 발광과 재접속',()=>{
 const {s,p,lv,a,key,player,heard}=session(['cell','lure','stick','chalk']);
 key('KeyB');assert.equal(p.stock.cell,1);
 player.battery=30;key('KeyB');key('Digit1');
 assert.equal(player.battery,75);assert.equal(p.stock.cell,0);
 lv.hitsCollider=()=>true;key('Digit2');assert.equal(p.stock.lure,1);
 lv.hitsCollider=()=>false;key('Digit2');assert.equal(heard.length,1);
 key('Digit3');assert.ok(s.tools.some(t=>t.group.children.some(c=>c.isPointLight)));
 lv.isWaterAt=()=>true;key('Digit4');assert.equal(p.stock.chalk,1);
 lv.isWaterAt=()=>false;key('Digit4');assert.equal(p.stock.chalk,0);
 a.seconds=2;gear.tick(s);assert.equal(heard.length,2);
 gear.dispose(s);assert.equal(lv.root.children.length,0);
 s.a=structuredClone(p.active);gear.begin(s,true);key('Digit1');
 assert.equal(lv.root.children.length,3);assert.equal(player.battery,75);
 s.a.seconds=130;gear.tick(s);
 assert.equal(s.tools.filter(o=>o.group.visible).length,1);
 gear.dispose(s);
});
test('218–220 · 현상, 조율, 비상 전원, 222~224 신호',()=>{
 const {s,a,key,lv}=session(['polaroid','radio','lamp'],3);
 key('Digit1');assert.equal(a.events[0].type,'anomaly');
 key('Digit2');
 for(let i=0;i<10&&a.gear.radio.hz!==a.gear.radio.target;i++)key('BracketRight');
 key('Digit3');assert.equal(lv.fixtures.emergency.size,9);
 a.gear.accessory='phones';const lines=[];gear.status(s,lines);
 assert.match(lines.join(''),/동작음.*|출구/);assert.equal(a.gear.radio.hz,a.gear.radio.target);
 a.gear.accessory='compass';gear.status(s,lines);assert.match(lines.join(''),/침 떨림/);
 a.seconds=12;gear.tick(s);assert.equal(lv.fixtures.emergency,null);
 gear.dispose(s);
 a.gear.roll=0;gear.begin(s,false);assert.equal(a.gear.marks.at(-1).kind,'echo');gear.dispose(s);
});
