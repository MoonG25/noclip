// NOCLIP Growth · synthetic accounts only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, event, init, settle, buy, effects, validate, use, payout, report, shop, policy, photoValue } from './index.js';

const start = (p,id='1',level=0)=>init(p,{id,runId:'run',level,seed:314,seconds:200,risk:150,have:0});
const lens={visible:true,coverage:.2,distance:5,rarity:1.5};
test('131–134 score-derived payout and fixed rewards',()=>{
  assert.deepEqual(payout(3000,150,70),{cr:315,xp:210});
  assert.deepEqual([85,100,130].map(rate=>payout(3000,150,rate).cr),[382,450,585]);
  assert.equal(payout(1,150,130,45).cr,45);
  const p=defaults(),a=start(p);
  assert.equal(settle(p,a,'death').cr,0);
  assert.throws(()=>settle(p,a,'death'));
  const b=start(p,'2'); b.risk=500;
  event(b,'objective',1);
  const r=settle(p,b,'death');
  assert.equal(r.cr,121);
  assert.equal(r.risk,150);
  assert.match(report(p,r),/data-buy="noise"/);
  buy(p,'noise',0);
  assert.equal(effects(p).noise,.97);
  assert.throws(()=>buy(p,'noise',0));
  assert.throws(()=>buy(p,'noise',1));
  assert.equal(p.cr,21);
});
test('135–145 precedence, pursuit cap, near miss, film quality and anti-farming',()=>{
  const p=defaults(),a=start(p);
  for(const type of ['room','anomaly','secret']) assert.ok(event(a,type,'attic'));
  assert.ok(!event(a,'room','attic'));
  for(const type of ['hide','evade','escapeChase']) assert.ok(event(a,type,1,{near:true}));
  assert.ok(!event(a,'escapeChase',1,{near:true}));
  assert.ok(event(a,'escapeChase',2));
  assert.ok(!event(a,'escapeChase',3));
  assert.deepEqual(a.events.map(e=>e.points),[500,400,300]);
  assert.ok(photoValue(lens)>photoValue({...lens,distance:20}));
  assert.ok(photoValue(lens)>photoValue({...lens,coverage:.1}));
  assert.ok(photoValue(lens)>photoValue({...lens,rarity:1}));
  assert.ok(!event(a,'photo',1,{...lens,visible:false}));
  assert.ok(event(a,'photo',1,lens));
  assert.ok(!event(a,'photo',1,lens));
  const first=settle(p,a,'death');
  assert.equal(first.tf,1); assert.equal(first.rd,3);
  const second=settle(p,{...a,id:'2'},'death');
  assert.ok(second.cr<first.cr); assert.equal(second.tf,0);
  assert.ok(second.events.every(e=>!e.first));
  assert.equal(settle(p,{...a,id:'3'},'death').cr,0);
  assert.throws(()=>settle(p,start(p,'pool',2),'death'));
});
test('138–143 streak, PB, perfect, legacy tape, pool observation',()=>{
  const p=defaults(); p.archive=[2];
  for (let i=0;i<6;i++) {
    const a=start(p,String(i),2);
    assert.ok(!event(a,'tape',2));
    for(let k=0;k<3;k++) event(a,'observe',k);
    event(a,'photo','reflection',lens); a.noteCount=0; a.roomCount=1;
    if(i>=1) a.seconds=150;
    const r=settle(p,a,'escape');
    assert.equal(r.rate,130); assert.equal(r.grade,'SSS');
    assert.equal(r.events.some(e=>e.type==='record'),i===1);
    assert.equal(r.events.some(e=>e.type==='streak'),i>0);
  }
  assert.equal(p.streak,2);
});
test('146–170 wallets, market, upgrade caps, repeated calculation, stock and errors',()=>{
  const p=defaults();
  assert.doesNotMatch(shop(p),/ TF| RD/);
  const a=start(p);
  event(a,'secret',1); event(a,'anomaly',2); event(a,'photo',1,lens);
  settle(p,a,'escape');
  buy(p,'rdDeal',0); assert.throws(()=>buy(p,'rdDeal',0));
  buy(p,'amber',0); buy(p,'research',0);
  assert.ok(shop(p).includes('하운드'));
  buy(p,'cell',0); assert.equal(use(p,'cell'),0);
  assert.throws(()=>use(p,'cell'));
  p.cr=100000;
  for (const [k,values] of Object.entries(policy.growth)) {
    const max=values[3]??5;
    for(let i=0;i<max;i++) buy(p,k,i);
    assert.throws(()=>buy(p,k,max));
  }
  const e=effects(p);
  assert.deepEqual(e,effects(p));
  assert.deepEqual([e.stamina,e.sprint,e.noise,e.battery,e.drain,e.slots],[1.25,1.05,.85,1.25,.8,2]);
  assert.throws(()=>validate({...p,tf:-1}));
  assert.throws(()=>validate({...p,stock:{cell:10}}));
  assert.throws(()=>validate({...p,paid:['1','1']}));
});
