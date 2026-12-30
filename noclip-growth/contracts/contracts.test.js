// 성장판 계약 검증 · 실제 원장과 동일한 규칙을 메모리 프로필에 적용한다.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults, start, available, periods, credit, validate, personalGoal} from './rules.js';
import {contracts} from './index.js';
import * as economy from '../economy/index.js';

const sunday=Date.UTC(2026,9,18,23,59,59);
const profile=()=>({...economy.defaults(),...defaults(),archive:[]});
let id=0;
function attempt(p,job,level=0,chain=null,now=sunday) {
  p.jobs.selected=job;
  const a={level,id:'a'+(++id),runId:chain?.runId??'r'+id,seconds:90,have:3,seed:314,
    snap:{battery:90},gear:{torch:p.gear?.torch??'stock'},noteCount:3};
  start(p,a,chain,now);
  economy.init(p,a);
  return a;
}
function finish(p,a,outcome='escape') {
  const before=p.cr;
  credit(p,a,outcome);
  const r=economy.settle(p,a,outcome);
  contracts.settled({},p,a,r);
  r.runId=a.runId;
  assert.equal(p.cr,before+r.cr);
  validate(p);
  return r;
}
function notes(a,n=3) {
  for(let i=0;i<n;i++)economy.event(a,'note',i);
}
function photo(a,subject='note',distance=3,chase=false){
  const d={distance,subject,coverage:.18,visible:true};
  economy.event(a,'photo',subject+(chase?':chase':''),d);
  contracts.photographed({a},d);
}
test('241–242 · 일요일 출발 동결, 갱신 후 보존, 중복 정산 차단',()=>{
  const p=profile();
  const before=periods(sunday), next=periods(sunday+2000);
  assert.equal(before.week+7,next.week);
  assert.equal(before.day+1,next.day);
  for(let i=0;i<3;i++){
    const a=attempt(p,null);
    notes(a);photo(a);
    const r=finish(p,structuredClone(a));
    assert.equal(r.jobs.paid,[70,0,240][i]);
    const totals=structuredClone(p);
    credit(p,a,'escape');
    assert.deepEqual(p,totals);
  }
  const monday=attempt(p,null,1,null,sunday+2000);
  notes(monday);photo(monday);
  assert.equal(finish(p,monday).jobs.paid,70);
  assert.deepEqual(p.jobs.days,[before.day,next.day]);
  assert.deepEqual(p.jobs.weeks,{[before.week]:9,[next.week]:3});
});
test('243–247 · 상충 조건, 장비, 시드, 현상금 경계와 의뢰 실패',()=>{
  const p=profile();
  const ids=(level,opts={})=>available(p,level,opts).map(j=>j.id);
  assert.ok(!ids(2).includes('research')&&!ids(2).includes('hound')&&ids(2).includes('sound'));
  assert.ok(!ids(0,{canPhoto:false}).includes('hound'));
  assert.ok(!ids(1,{noteCount:0}).includes('survey'));
  assert.ok(!ids(3,{forcedLight:true}).includes('dark'));
  assert.ok(!ids(0).includes('eco')&&ids(0,{torch:'eco'}).includes('eco'));
  for(const [job,price] of [['quiet',300],['dark',500],['hound',400],['complete',600],['research',440],['survey',230]]) {
    const a=attempt(p,job);
    notes(a);photo(a,'hound',5,true);photo(a);
    contracts.take({a},{type:'note'});
    assert.equal(finish(p,a).jobs.paid,price+(job==='quiet'?70:0)+(job==='hound'?240:0));
    const b=attempt(p,job);
    b.sprinted=b.flashes=true;photo(b,'hound',5.01);
    assert.equal(finish(p,b).jobs.passed,false);
  }
  const fatal=attempt(p,'quiet');
  assert.equal(finish(p,fatal,'death').jobs.paid,0);
  assert.equal(new Set(Array.from({length:10},(_,i)=>personalGoal(201+i))).size,10);
  const a=attempt(p,'personal');photo(a);photo(a,'key');
  assert.ok(finish(p,a).jobs.passed);
  assert.deepEqual(p.jobs.personal,[201]);
  assert.ok(!ids(0).includes('personal'));
});
test('249 · 다른 runId에 진행을 이월하지 않음, 중단 복구와 완료, 사망',()=>{
  const p=profile(), a=attempt(p,'relay',1);
  notes(a);
  const first=finish(p,a);
  assert.ok(first.jobs.relay&&!first.jobs.passed);
  const b=attempt(p,'quiet',2,structuredClone(first));
  assert.equal(b.jobs.id,'relay');notes(b);
  const r=finish(p,structuredClone(b));
  assert.equal(r.jobs.paid,700);
  assert.equal(attempt(p,null,2).jobs.relay,false);
  const failure=attempt(p,'relay',0);notes(failure);
  assert.equal(finish(p,failure,'death').jobs.relay,false);
});
test('248·250 · 기밀 → 원본 4개 → 설비실의 마지막 신호',()=>{
  const p=profile(), has=k=>available(p,3).some(j=>j.id===k);
  assert.ok(!has('secret')&&!has('final'));
  p.archive=[0];assert.ok(has('secret'));
  const a=attempt(p,'secret');notes(a);photo(a);finish(p,a);
  assert.ok(!has('secret')&&!has('final'));
  p.archive=[0,1,2,3];assert.ok(has('final'));
  const b=attempt(p,'final',3);
  b.have=1;photo(b,'breaker');b.have=3;
  assert.equal(finish(p,b).jobs.paid,950);
  assert.ok(p.finalContract&&!has('final'));
});
