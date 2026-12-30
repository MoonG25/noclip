// 성장판 · 오염 없는 길, 변형과 정화, 선택 공간의 도달성
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {LEVELS} from '../../src/data/levels/index.js';
import {generateLayout} from '../../src/world/layout.js';
import {RNG} from '../../src/core/rng.js';
import {locate} from './annex.js';
import {phase,mutation} from './index.js';
import {deform} from './body.js';

test('313 · 손과 추가 관절, 호흡과 그림자 제거, 원본 모드',()=>{
  const hand=new Group(),thumb=new Group(),root=new Group();
  hand.add(new Group(),thumb);
  const g={player:{hand,pos:{x:0,z:0}},level:{root,groundAt:()=>0},settings:{comfort:true}};
  for(const corruption of [0,24,25,50,75,100]) {
    const n=phase({corruption});
    assert.equal(n,Math.min(3,Math.floor(corruption/25)));
    const m={voice:1,breath:1};
    mutation.effects({a:{corruption}},m);
    assert.equal(m.voice>1,n>0);
    assert.equal(m.breath>1,n>0);
    if(!n)continue;
    const restore=deform(g,n);
    restore.update(3);
    assert.equal(root.children.length,1);
    assert.ok(thumb.scale.y>1);
    restore.dispose();
    assert.deepEqual(thumb.scale.toArray(),[1,1,1]);
    assert.equal(root.children.length+thumb.children.length,0);
    assert.equal(hand.children.length,2);
  }
  assert.equal(phase({corruption:100,original:true}),0);
});
test('318 · 4×100개 기본 레이아웃의 독립 공간과 원본 경로 보존',()=>{
  for(const theme of LEVELS)for(let seed=0;seed<100;seed++){
    const layout=generateLayout(theme,new RNG(seed),seed),g=layout.grid;
    const exit=layout.exitFace>>2;
    const l={grid:g,layout,items:[],spawnDist:layout.spawnDist,exit:{x:g.centerX(exit),z:g.centerZ(exit)},
      hitsCollider:()=>false,isWaterAt:(x,z)=>!!layout.water[g.cellAt(x,z)]};
    const edges=g.edges.slice(),q=locate(l);
    assert.ok(q&&q.cell!==exit&&q.cell!==layout.spawn);
    assert.ok(g.findPath(layout.spawn,q.cell,null,[]).length>=2);
    assert.deepEqual(g.edges,edges);
    let reads=0;
    const s={a:{corruption:50},annex:q,hook(){reads++},save(){},
      g:{hud:{message(){}},audio:{sfx:{click(){}}},player:{pos:q},level:{...l,lineOfSight:g.lineOfSight.bind(g)}}};
    mutation.key(s,'KeyK');mutation.key(s,'KeyK');
    assert.equal(reads,1);
  }
});
