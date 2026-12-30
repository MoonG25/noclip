// NOCLIP 성장판 · 가상 프로필로 수집 대장과 중복 지급을 검증한다.
import assert from 'node:assert/strict';
import test from 'node:test';
import { defaults,settleCollection,actors,validate,unlockTape,unlockTitle,catalogReport,totals,recordAnomaly } from './records.js';
import { ids } from '../crew/roster.js';
import { defaults as wallet, init, event, settle } from '../economy/index.js';
import { pack,unpack } from '../vault/schema.js';

const profile=()=>({...wallet(),...defaults(),jobs:{personal:[]},archive:[],history:[],active:null,
  progress:{unlocked:0,best:{},seen:{},clears:{}}});
function play(p,level,variant) {
  const enemy=actors[level];
  const a={id:'qa-'+p.history.length,level,seed:42,risk:100,seconds:65,have:0,variantSignal:enemy,elite:true};
  init(p,a);
  event(a,'room',2);event(a,'secret','blind:9');
  if(enemy) {
    event(a,'encounter',enemy);event(a,'escapeChase',42,{near:true});
    event(a,'photo',enemy,{distance:4,coverage:.2,visible:true,subject:enemy});
    event(a,'note',1); event(a,'objective',4);
    event(a,'anomaly','필름 속 잔상');
    event(a,'anomaly','손상된 VHS 잔상');
    recordAnomaly(a,'mirror');recordAnomaly(a,'mirror');recordAnomaly(a,'vent');
  }else{
    for(const key of ['수면 반사','타일 조사','음원 추적'])event(a,'observe',key);
  }
  const r=settle(p,a,variant===undefined?'escape':'death');
  Object.assign(r,{distance:45,variant:variant??1});
  settleCollection(p,a,r);
  p.history.push(r);
  validate(p);
  return {a,r};
}
test('266–275 · 정산 자료, 조우, 통계, 이력, 강화·희귀 구분',()=>{
  const p=profile();
  assert.equal(catalogReport(p).percent,0);
  play(p,2);
  assert.deepEqual(p.collection.actors,[]);
  assert.ok(p.collection.tapes.includes('hydro'));
  for(let variant=0;variant<3;variant++)play(p,0,variant);
  const data=totals(p.history);
  assert.deepEqual(data,{distance:180,seconds:260,evades:3,wins:1,losses:{hound:3},rooms:4});
  assert.equal(p.collection.witness.length,4);
  assert.equal(p.collection.deaths.length,3);
  assert.deepEqual(p.collection.variants,['hound']);
  assert.deepEqual(p.collection.elite,['hound']);
  unlockTitle(p,'가상 칭호');unlockTitle(p,'가상 칭호');p.title='가상 칭호';
  validate(p);
  assert.throws(()=>unlockTape(p,'nonexistent'));
  const backup=pack(p);
  const restored=unpack(backup,profile,validate);assert.deepEqual(restored.collection,p.collection);
  restored.collection.titles.push('가상 칭호');
  assert.throws(()=>validate(restored));
});
test('275,276,280 · 기간·사망 수집 제외, 고난도와 외형 마지막 해금 후 100% 보상은 한 번',()=>{
  const p=profile();
  p.archive=[0,1,2,3];
  p.xp=8000;p.jobs.personal=[...ids];
  for(const level of [0,1,2,3])play(p,level);
  assert.ok(catalogReport(p).percent<100);
  unlockTape(p,'deep');unlockTitle(p,'심층 기록관');
  const before=catalogReport(p);
  assert.equal(before.total-before.n,1);
  assert.equal(p.collection.complete,false);
  p.cosmetics.push('negative');
  const {a,r}=play(p,3);
  const report=catalogReport(p);
  assert.equal(report.percent,100);
  assert.ok(report.groups.every(g=>g.percent===100));
  assert.equal(p.collection.complete,true);
  assert.ok(p.collection.tapes.includes('master'));
  assert.ok(p.collection.titles.includes('복원 책임자'));
  assert.equal(p.collection.deaths.length,0);
  const backup=pack(p);
  settleCollection(p,a,r);
  assert.deepEqual(pack(p),backup);
  assert.equal(p.collection.rewards.filter(x=>x.key==='uncut').length,1);
  assert.equal(catalogReport(unpack(backup,profile,validate)).percent,100);
});
