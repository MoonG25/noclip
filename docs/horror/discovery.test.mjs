import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Texture } from 'three';
import { LEVELS } from '../../src/data/levels/index.js';
import { RNG } from '../../src/core/rng.js';
import { generateLayout } from '../../src/world/layout.js';
import { Grid, OPEN, WALL } from '../../src/world/grid.js';
import { Level } from '../../src/world/level.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { Hound } from '../../src/entities/hound.js';
import { Backflow } from '../../src/entities/backflow.js';
import { Player } from '../../src/player/player.js';

const textures = {};
const materials = new MaterialLibrary({ get: k => textures[k] ??= new Texture() });
const camera = new PerspectiveCamera(72,16/9,.05,90);

test('00 · 활성 전 퓨즈와 걸음 소리를 첫 순찰에 이월하지 않는다', () => {
  const level = new Level(LEVELS[0],3,materials);
  const e = new Hound(materials), p = new Player(camera);
  const { grid, layout } = level;
  e.reset(level);
  p.reset(grid.centerX(layout.spawn),grid.centerZ(layout.spawn),0);
  e.learning = true;
  e.grace = e.cfg.firstGrace;
  const home = e.pos.clone();
  for (let k=1; k<=1200; k++) {
    assert.equal(e.hear(p.pos.x,p.pos.z,999),false);
    assert.deepEqual(e.update(.05,{player:p,camera,level,time:k*.05,have:2}),[]);
    assert.ok(!e.active && !e.chasing && !e.proximity());
  }
  assert.ok(e.update(.05,{player:p,camera,level,time:60.05,have:2}).includes('awake'));
  assert.ok(home.equals(e.pos) && !e.hearing.relay && !e.foot && !e.chasing);
  e.reset(level);
  assert.equal(e.grace,25);
  assert.equal(e.learning,false);
  level.dispose();
});

test('02 · 같은 수역, 세 건널목, 출구 벽, 마른 우회로와 첫 시야', () => {
  for (const seed of [...Array.from({length:64},(_,i)=>i+1),1273,1996]) {
    const m = generateLayout(LEVELS[2],new RNG(seed),seed);
    const { grid:g, water, entityCell:e, spawn, deck, crossings } = m;
    const exit = m.exitFace >> 2;
    assert.ok(water[e] && !water[spawn] && !water[exit]);
    assert.equal(g.edge(exit,m.exitFace&3),WALL);
    const field = g.distances(e,i=>water[i]);
    assert.ok(water.every((w,i)=>!w || field[i]>=0));
    assert.ok(g.distances(spawn,i=>!water[i])[exit]>=0);
    assert.ok(g.lineOfSight(g.centerX(spawn),g.centerZ(spawn),g.centerX(e),g.centerZ(e)));
    assert.deepEqual(deck.filter(i=>water[i]),crossings);
    assert.equal(deck.length-1,m.spawnDist[exit]);
    const left = g.distances(exit);
    assert.ok(left[crossings[2]]/left[spawn]>.2);
    assert.ok(left[deck[deck.indexOf(crossings[2])+1]]/left[spawn]<=.2);
  }
});

function lane() {
  const theme = LEVELS[2], grid = new Grid(theme);
  grid.edges.fill(OPEN,0,-1);
  const water = new Uint8Array(grid.size);
  for(let x=1;x<=9;x++) water[grid.index(x,3)] = 1;
  const layout = { water, entityCell:grid.index(1,3), spawn:grid.index(9,4), exitFace:grid.index(18,4)*4 };
  const level = Object.assign(Object.create(Level.prototype), {
    grid, layout, colliders:new ColliderGrid(grid), theme, S:grid.S, W:grid.W, H:grid.H,
  });
  const e = new Backflow(materials), p = new Player(camera);
  e.reset(level);
  p.reset(30,14,Math.PI/2);
  return { e,p,level };
}

test('02 · 실제 수중 질주에 대한 가속과 24m 직선 돌진, 저프레임 포획', t => {
  for (const hz of [10,20,60]) {
    const { e,p,level } = lane();
    const dt = 1/hz;
    p.keys.add('KeyW');
    p.keys.add('ShiftLeft');
    for (let i=0;i<hz;i++) p.update(dt,i*dt,level);
    const sprint = p.vel.length();
    assert.ok(Math.abs(sprint-3.1)<.01);
    p.reset(30,14,0);
    let top=0, seen, fast, near, caught;
    for(let k=1;k<=4*hz;k++) {
      const prev = e.pos.clone(), time = k*dt;
      const ev = e.update(dt,{player:p,camera,time});
      const speed = e.pos.distanceTo(prev)/dt;
      top = Math.max(top,speed);
      if (k===1) assert.ok(ev.includes('surface') && e.yaw>0 && speed>0);
      if (speed>8) fast ??= time;
      if (e.dist<12) seen ??= time;
      if (e.dist<3) near ??= time;
      if (ev.includes('caught')) { caught=time; break; }
    }
    assert.ok(top/sprint>2.5 && top/sprint<3.5 && fast<.6 && caught>near && near>seen);
    t.diagnostic(JSON.stringify({hz,sprint,top,fast,half:seen,near,caught}));
  }
});

test('02 · 한 칸짜리 마른 모서리와 기둥, 닫힌 벽 너머를 관통하지 않는다', () => {
  const {e,p,level} = lane();
  const g = level.grid;
  level.layout.water[g.index(2,4)] = 1;
  assert.equal(e._openWater({x:10,z:18}),false);
  level.colliders.addBox(12,14,.6,.6);
  assert.equal(e._openWater({x:14,z:14}),false);
  g.setEdge(g.index(1,3),0,WALL);
  for(let k=0;k<50;k++) {
    assert.ok(!e.update(.1,{player:p,camera,time:k*.1}).includes('caught'));
    assert.ok(e.pos.x<8 && e.swim);
  }
});
