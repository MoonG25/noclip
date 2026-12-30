// NOCLIP Growth · reproducible Monte Carlo projection; no user profiles are read.
import { defaults, init, event, settle, buy, offer } from './index.js';
import * as skills from '../skills/catalog.js';
import * as equipment from '../gear/catalog.js';
import {unlocked} from '../crew/roster.js';
import {defaults as mastery} from '../mastery/rules.js';
import {modify,camera} from '../expedition/rules.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const progress=process.argv.includes('--growth');
const cohort = [
  // name, escape probability, rooms, notes, hunt, preferred risk, photo
  ['신규',.32,4,.3,.15,100,.35],
  ['숙련',.8,7,.45,.65,100,.55],
  ['탐색',.52,11,.85,.32,100,.85],
  ['위험 선호',.39,5,.4,.65,200,.75],
  ['연속 사망',0,3,.25,.18,100,.2],
];
const output=[];
for (const [name,chance,rooms,note,hunt,risk,film] of cohort) {
  let state=960314;
  const draw=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const samples=[];
  for(let j=0;j<100;j++){
    const p={...defaults(),...skills.defaults(),...equipment.defaults(),...mastery(),history:[]},gaps=[],marks={};
    function growth(i,r){
      const mark=(key,ready)=>{if(ready)marks[key]??=i};
      p.history.push(r);
      if(!p.upgrades.noise&&p.cr>=100){buy(p,'noise',0);mark('first',true);return}
      const order=[183,182,195,186,185,196,188,189];
      const id=order.find(k=>!p.skills.owned.includes(k));
      if(id&&!skills.unmet(p,skills.catalog[id]))skills.edit(p,'learn',id,0,p.skills.revision);
      if(p.skills.owned.includes(182)&&!p.gear.owned.includes('shoe')&&p.cr>=220)equipment.edit(p,'buy','shoe',p.gear.rev);
      mark('passive',p.skills.owned.includes(183));
      mark('active',p.skills.owned.includes(182));
      mark('crew',unlocked(p,202));
      mark('build',p.skills.owned.includes(196)&&p.gear.owned.includes('shoe'));
      mark('forbidden',p.skills.owned.includes(189));
      mark('prestige',p.xp>=p.mastery.threshold);
    }
    let last=0,first=0,twenty=0,win=0;
    const order=['noise','stamina','battery','drain','walk'];
    for(let i=1;i<=100;i++) {
      const won=draw()<chance;
      win+=Number(won);
      const a=init(p,{id:String(i),level:0,seed:Math.floor(draw()*1000000),risk,seconds:90+draw()*240,
        have:won?3:Math.floor(draw()*4),noteCount:4,sprinted:draw()>.1});
      for(let k=0;k<rooms;k++) event(a,'room',k);
      for(let k=0;k<a.have;k++) event(a,'objective',k);
      for(let k=0;k<4;k++) if(draw()<note) event(a,'note',k);
      if(draw()<hunt) event(a,'escapeChase',1,{near:draw()<.2});
      if(draw()<film) event(a,'photo','hound',{visible:true,coverage:draw()*.35,distance:draw()*10});
      if(draw()<.08) event(a,'secret',100);
      const r=settle(p,a,won?'escape':'death');
      if(progress){growth(i,r);continue}
      const item=order[p.purchases.length%order.length],o=offer(p,item);
      if(o.n<o.max&&p.cr>=o.cost) {
        buy(p,item,o.n); first ||= i;
        gaps.push(i-last); last=i;
      }
      if(i===20) twenty=p.earned.cr;
    }
    if(progress){samples.push(marks);continue}
    samples.push({first,twenty,earned:p.earned.cr,spent:p.earned.cr-p.cr,rank:p.purchases.length,
      xp:p.xp,long:Math.max(...gaps),avg:gaps.reduce((a,b)=>a+b,0)/gaps.length,win});
  }
  if(progress){
    const row={name};
    for(const key of ['first','passive','active','crew','build','forbidden','prestige']){
      const values=samples.map(v=>v[key]||Infinity).sort((a,b)=>a-b);
      row[key]=Number.isFinite(values[50])?values[50]:'>100';
      row[key+'Reached']=values.filter(Number.isFinite).length;
    }
    output.push(row);continue;
  }
  const percentile=(k,q=.5)=>Number(samples.map(s=>s[k]).sort((a,b)=>a-b)[Math.floor(q*samples.length)].toFixed(1));
  output.push({name,...Object.fromEntries(Object.keys(samples[0]).map(k=>[k,percentile(k)])),slow90:percentile('long',.9)});
}
console.table(output);
if(progress){
 const styles=['은신','속도','탐험','촬영'].map((style,i)=>{
   const m={noise:1,regen:1,memory:0,sprint:1},d={distance:4,coverage:.1};
   const s={a:{level:0,events:Array(3).fill({type:'room'}),expedition:{perks:[],style:i,trait:-1}},
     g:{player:{crouch:1,stamina:1}}};
   modify(s,m);camera(s,d);
   return {style,quiet:1/m.noise,speed:m.sprint,rest:m.regen,photo:d.coverage/.1};
 });
 for(const k of ['quiet','speed','rest','photo']){
   const list=styles.map(row=>row[k]);
   assert.equal(list.filter(v=>v>1).length,1);
 }
 console.table(styles);
 writeFileSync(new URL('growth.json',import.meta.url),JSON.stringify({output,styles},null,2));
}
