// NOCLIP 성장판 · N319–320 정산 중복과 분기 경계 검증
import assert from 'node:assert/strict';
import test from 'node:test';
import {threshold,resolveEnding,choose,validate} from './rules.js';
import {pack,unpack} from '../vault/schema.js';
const state={
  corruption:0,humanity:60,archive:[0,1,2,3],finalContract:false,conclusions:[],
  history:[{id:'final',level:3,outcome:'escape',original:false}],progress:{unlocked:3,best:{},clears:{},seen:{}},
  receipt:'final',active:null,cr:175,tf:2,rd:4,xp:312,paid:['final']
};
test('319 · 오염도, 인간성, 채널 수, 최종 의뢰 조건을 구분한다',()=>{
  const hidden={...state,corruption:20,humanity:80,finalContract:true};
  assert.equal(resolveEnding(state,'return'),'freedom');
  assert.equal(resolveEnding(hidden,'return'),'hidden');
  for(const delta of [{archive:[1,2,3]},{finalContract:false},{humanity:79},{corruption:21}])
    assert.equal(resolveEnding({...hidden,...delta},'return'),'freedom');
  assert.equal(resolveEnding({...state,humanity:59},'return'),'return');
  assert.equal(resolveEnding({...state,corruption:100},'return'),'return');
  assert.equal(resolveEnding({...state,humanity:39},'assimilate'),'assimilate');
  assert.equal(resolveEnding({...state,humanity:40},'assimilate'),'echo');
  assert.equal(resolveEnding({...state,corruption:60},'assimilate'),'assimilate');
});
test('320 · 재시도, 중복 선택, 원본 가드와 백업 복원',()=>{
  const p=structuredClone(state);
  const r=p.history[0];
  r.threshold=threshold(p);
  p.corruption=90;
  assert.equal(choose(p,'final','return').path,'freedom');
  const packed=pack(p);
  const loaded=unpack(packed,()=>({}),validate);
  assert.equal(choose(loaded,'final','assimilate').path,'freedom');
  assert.deepEqual(pack(loaded),packed);
  p.receipt='retry';p.history.push({...r,id:'retry',threshold:threshold(p)});
  assert.equal(choose(p,'retry','assimilate').path,'assimilate');
  assert.equal(p.conclusions.length,2);
  assert.deepEqual([p.cr,p.tf,p.rd,p.xp,p.paid],[175,2,4,312,['final']]);
  for (const delta of [{original:true},{outcome:'death'},{level:1}]) {
    const profile=structuredClone(state);
    Object.assign(profile.history[0],delta);
    assert.throws(()=>choose(profile,'final','return'));
  }
  p.conclusions[0].path='hidden';assert.throws(()=>validate(p));
});
