import test from 'node:test';
import assert from 'node:assert/strict';
import { Texture, Vector3 } from 'three';
import { MaterialLibrary } from '../../src/render/materials.js';
import { Level } from '../../src/world/level.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { Grid, WALL } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { Fixtures, STEADY } from '../../src/world/fixtures.js';
import { Patrol } from '../../src/entities/patrol.js';
import { Hound } from '../../src/entities/hound.js';
import { watchEdge, edgeWaypoint } from '../../src/entities/pursuit.js';
import { Tracker } from '../../src/broadcast/manager.js';
import { Blueprint, pt, zone } from '../../src/house/map.js';
import { Resident } from '../../src/house/hunt.js';

const textures = {};
const mat = new MaterialLibrary({ get: k => textures[k] ??= new Texture() });

test('00·01 교차로를 지나 다음 칸까지 간다. 순찰 목적지와 이탈 방향, 경로 비용', () => {
  for (const theme of LEVELS.slice(0,2)) {
    const lv = new Level(theme, 13, mat), g = lv.grid;
    const fields = [lv.layout.exitFace >> 2, ...lv.items.filter(o => o.type === theme.goal.item)
      .map(o => g.cellAt(o.x,o.z))].map(i => g.distances(i));
    const patrol = new Patrol(lv);
    let start = lv.layout.entityCell, count = 0, passes = 0;
    const flood = g._flood;
    g._flood = function(...args) { count++; return flood.apply(this,args); };
    for (let k = 0; k < 30; k++) {
      const last = patrol.history.at(-1);
      count = 0;
      const path = patrol.next(lv,start);
      assert.ok(count <= 3 && path.length);
      for (const xy of path) {
        const cell = g.index(...xy);
        assert.ok([0,1,2,3].some(d => g.edge(start,d) !== WALL && g.neighbor(start,d) === cell));
        start = cell;
      }
      assert.ok(fields.every(d => d[start] >= 2));
      if (patrol.route) {
        assert.ok(path.length >= 3);
        assert.notEqual(patrol.history.at(-1).dir, last?.dir);
        assert.equal(patrol.history.at(-1).cells[1], g.index(...path.at(-2)));
        passes++;
      }
      assert.ok(patrol.history.length <= 3);
    }
    assert.ok(passes > 20);
    lv.dispose();
  }
});

test('00 같은 소리 뒤 다른 무음 위치, 실제 소리 우선, 수색 종료와 객체 재사용', () => {
  const lv = new Level(LEVELS[0],3,mat);
  const a = new Hound(mat), b = new Hound(mat);
  const positions = [new Vector3(2,0,2), new Vector3(78,0,2)];
  for (const e of [a,b]) {
    e.reset(lv);
    e.active = true;
    e.path = e.patrol.next(lv,lv.layout.entityCell);
    assert.ok(e.hear(e.pos.x,e.pos.z,17,lv,'step'));
    assert.ok(e.chasing && !e.path.length);
  }
  for (let i=0;i<720;i++) {
    for (const [k,e] of [a,b].entries()) {
      e.update(1/30,{level:lv,time:i/30,player:{pos:positions[k]}});
      if (i < 410) assert.ok(e.patrol.rest > 0);
    }
    assert.deepEqual([a.state,a.path,a.pos],[b.state,b.path,b.pos]);
  }
  assert.equal(a.state,'wander');
  const old = a.patrol;
  a.reset(lv);
  assert.notEqual(old,a.patrol);
  assert.deepEqual([a.patrol.rest,a.patrol.history.length,a.patrol.turn,a.path.length,a.active],[0,0,0,0,false]);
  lv.dispose();
});

test('03 두 번 목격한 뒤 중심이 가려진 어두운 칸을 통과하고, 점등 시 취소한다', () => {
  const grid = new Grid({W:7,H:7,cell:4,doorW:1.3});
  grid.edges.fill(0,0,-1);
  const lv = Object.assign(Object.create(Level.prototype), {
    grid,W:7,H:7,S:4,fixtures:new Fixtures(grid),items:[],layout:{exitFace:0},colliders:new ColliderGrid(grid),
  });
  lv.fixtures.state[24] = STEADY;
  lv.colliders.addBox(14.15,18,.45,.45);
  const e = {pos:{x:10,z:14}, lurking:true, passable:()=>i=>!lv.fixtures.isLit(i)};
  const watch = z => watchEdge(e,lv,{x:14,z},.1);
  for(const z of [14,15.4,14]) assert.equal(watch(z),undefined);
  e.edgeRoute = watch(15.4);
  assert.equal(e.edgeRoute?.path.length,2);
  assert.ok(edgeWaypoint(e,lv,{x:14,z:15.4},.05));
  lv.fixtures.state[31] = STEADY;
  assert.equal(edgeWaypoint(e,lv,{x:14,z:15.4},.05),undefined);
  assert.equal(e.edgeRoute,null);
});

test('04 과거 단서의 확인 지점으로 곧바로 역주행하지 않는다', () => {
  const t = new Tracker();
  t.start({ home:{x:4,z:4}, side:1, clear:()=>true, path:(a,b)=>[b] });
  t.active = true;
  t.lastAt = 0;
  t.go('확인',0);
  const routes = [];
  for(let k=120;k<540;k++) {
    t.update(k,null,()=>{});
    if (t.state==='수색' && routes.at(-1)!==t.next) routes.push(t.next);
  }
  assert.ok(routes.length >= 2);
  assert.notDeepEqual(routes[1],t.plan.home);
});

test('05 중정 너머 마지막 목격 뒤 양쪽 회랑과 층계참을 순찰하고 무음 이동은 전달되지 않는다', () => {
  const map = new Blueprint(1996), a = new Resident(map), b = new Resident(map);
  for (const e of [a,b]) {
    for(let k=0;k<160;k++) e.update(pt(15.5,22),0,0);
    assert.ok(e.los && e.glass);
  }
  const places = new Set();
  for(let k=0;k<3200;k++) {
    a.update(pt(23,5,-1),1,0);
    b.update(pt(34,7,-1),1,0);
    assert.ok(!a.los && !b.los);
    assert.deepEqual([a.state,a.goal,a.path,a.pos],[b.state,b.goal,b.path,b.pos]);
    if(a.state==='순찰') places.add(zone(a.pos));
  }
  for(const place of ['대연회장','동쪽 회랑','주방 뒷계단','초상화 회랑']) assert.ok(places.has(place));
});
