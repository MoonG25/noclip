// node --test docs/horror/senses.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Grid, DOOR, OPEN, WALL } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { Level } from '../../src/world/level.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { Hound } from '../../src/entities/hound.js';
import { HoundTrail, runningStep } from '../../src/entities/houndTrail.js';
import { Backflow } from '../../src/entities/backflow.js';
import { waterFlank } from '../../src/entities/waterTrail.js';
import { freeEntitySpawn } from '../../src/horror/environment/layout.js';

const tex = new Proxy({}, { get: (o, k) => (o[k] ??= new THREE.Texture()) });
const materials = new MaterialLibrary({ get: k => tex[k] });

function field(pool = false) {
  const grid = new Grid({ W: 6, H: 6, cell: 4, doorW: 1.3, wrap: pool });
  grid.edges.fill(OPEN, 0, -1);
  const water = new Uint8Array(grid.size).fill(pool ? 1 : 0);
  return Object.assign(Object.create(Level.prototype), {
    grid, W: 6, H: 6, S: 4, colliders: new ColliderGrid(grid), items: [],
    layout: { entityCell: 14, spawn: 21, exitFace: 0, water },
    theme: LEVELS[pool ? 2 : 0],
  });
}

test('로비와 교실 순찰은 먼 구석에서 시작하지 않고 목표와 출구 앞을 비운다', () => {
  for (const theme of [LEVELS[0], LEVELS[1]]) {
    const grid = new Grid({ W: 18, H: 8, cell: 4, doorW: 1.3 });
    grid.edges.fill(OPEN, 0, -1);
    const spawnDist = grid.distances(0);
    const lv = Object.assign(Object.create(Level.prototype), {
      grid, theme, S: grid.S, W: grid.W, H: grid.H, colliders: new ColliderGrid(grid),
      spawnDist, maxDist: Math.max(...spawnDist), layout: { spawn: 0, entityCell: 17, exitFace: 130 * 4 },
      items: [{ x: 26, z: 30, type: theme.goal.item }],
    });
    freeEntitySpawn(lv);
    const origin = lv.layout.entityCell;
    const dist = grid.distances(origin);
    assert.ok(spawnDist[origin] >= lv.maxDist * .55);
    assert.ok(dist[130] >= 3 && dist[132] >= 3 && Math.min(dist[130], dist[132]) <= 7);
    assert.ok(!lv.hitsCollider(grid.centerX(origin), grid.centerZ(origin), .43));
    freeEntitySpawn(lv);
    assert.equal(lv.layout.entityCell, origin);
  }
});

test('역류는 경계를 이은 수면에서 직진하되 마른 칸과 기둥을 가로지르지 않는다', () => {
  const lv = field(true), e = new Backflow(materials);
  e.reset(lv);
  e.pos.set(22, 0, 10);
  const goal = { x: 6, z: 10 };
  assert.ok(e._openWater(goal));
  lv.layout.water[lv.grid.cellAt(2, 10)] = 0;
  assert.ok(!e._openWater(goal));
  lv.layout.water.fill(1);
  lv.colliders.addBox(2, 10, .8, .8);
  assert.ok(!e._openWater(goal));
});

test('하운드는 세 번의 일관된 질주만 짧게 예측하고 벽 너머나 역방향으로 앞서지 않는다', () => {
  const l = field();
  const a = { x: 4, z: 10, age: .35 }, b = { x: 5.75, z: 10, age: .35 };
  const c = { x: 7.5, z: 10 };
  assert.equal(runningStep(l, a, b), undefined);
  assert.deepEqual(runningStep(l, b, c), { x: 8.8, z: 10 });
  assert.equal(runningStep(l, b, { x: 4, z: 10 }), undefined);
  assert.equal(runningStep(l, { ...b, age: .8 }, c), undefined);
  l.colliders.addBox(8, 10, .2, 4);
  assert.equal(runningStep(l, b, c), undefined);
});

test('새 소리에 방향을 바꾸고 들리지 않은 발소리는 무시한다', () => {
  const l = field(), h = new Hound(materials);
  h.reset(l);
  h.active = true;
  for (const x of [4, 5.75, 7.5]) {
    if (h.foot) h.foot.age = .35;
    assert.ok(h.hear(x, 10, 17, l, 'step'));
  }
  assert.ok(h.lead);
  assert.equal(h.hear(22, 22, 2.04, l, 'step'), false);
  assert.equal(h.lead.x, 8.8);
  assert.ok(h.hear(10, 14, 11, l));
  assert.deepEqual(h.huntTarget, { x: 10, z: 14 });
  assert.equal(h.lead, null);
  assert.equal(h.foot, null);
  assert.equal(h.reaction, .48);
});

test('반복 수색은 방문한 길과 목표를 피해 옆길에서 듣고 오래된 단서는 버린다', () => {
  const l = field(), trail = new HoundTrail(), p = { x: 10, z: 10 };
  l.items.push({ type: 'fuse', x: 14, z: 10 });
  trail.begin(l, [2, 2]);
  assert.equal(trail.choose(l, p, [3, 2]), undefined);
  trail.remember(13);
  trail.time = 8;
  trail.begin(l, [2, 2]);
  assert.deepEqual(trail.choose(l, p, [1, 2]), [2, 3]);
  assert.deepEqual(trail.watch, { x: 10, z: 14 });
  trail.time += 17;
  trail.begin(l, [2, 2]);
  assert.equal(trail.watch, null);
  assert.equal(trail.choose(l, p, [2, 3]), undefined);
  l.grid.setEdge(14, 1, WALL);
  l.grid.setEdge(14, 3, WALL);
  trail.begin(l, [2, 2]);
  assert.equal(trail.choose(l, p, [2, 3]), undefined);
});

test('하운드가 재청취할 때는 가까이 있어도 잡히지 않는다', () => {
  const level = field(), h = new Hound(materials);
  h.reset(level);
  h.active = true;
  h._goSearch([2, 2], 9);
  h.trail.watch = { x: 10, z: 10 };
  h.scentT = 5;
  const player = { pos: new THREE.Vector3(10.45, 0, 10), crouch: 0 };
  const camera = new THREE.PerspectiveCamera();
  for (let i = 0; i < 31; i++) {
    const ev = h.update(.05, { level, player, camera, time: i * .05 });
    if (!i) assert.ok(ev.includes('listen'));
    assert.ok(!ev.includes('caught'));
  }
  h.reset(level);
  assert.equal(h.trail.previous, null);
  assert.equal(h.trail.protect, 0);
});

test('역류는 네 칸이 열린 물길에서만 동률 경로를 쓰고 후반에는 기존 추적을 유지한다', () => {
  const level = field(true), e = new Backflow(materials);
  e.reset(level);
  const flank = () => waterFlank(e, 14, 21, 2);
  assert.equal(flank().side, 20);
  assert.equal(waterFlank(e, 14, 21, 0), undefined);
  level.grid.setEdge(20, 0, DOOR);
  assert.equal(flank(), undefined);
  level.grid.setEdge(20, 0, OPEN);
  level.layout.water[20] = 0;
  assert.equal(flank(), undefined);
  level.layout.water[20] = 1;
  assert.equal(waterFlank(e, 17, 18, 2).side, 23);
  e.phase = 2;
  assert.equal(flank(), undefined);
});

function pool() {
  const level = field(true), e = new Backflow(materials);
  level.layout.spawn = 15; // 입수 지점과 마른 칸 모두 상륙 단계 전이다.
  level.layout.water[13] = 0;
  e.reset(level);
  e.disturbed = e.active = true;
  e.wakeT = 3;
  e.pos.set(10, 0, 14);
  const player = { pos: new THREE.Vector3(), vel: new THREE.Vector2(), yaw: 0 };
  const camera = new THREE.PerspectiveCamera();
  let time = 0;
  function tick(wet, dt = .05) {
    time += dt;
    player.pos.set(wet ? 8.35 : 7.6, 0, 10);
    return e.update(dt, { player, camera, level, time });
  }
  return { e, level, tick };
}

test('입수한 첫 틱에 반응하고 짧은 왕복은 포획 유예를 갱신하지 않는다', () => {
  for (const hz of [10, 20, 30, 60]) {
    const { e, level, tick } = pool();
    const start = e.pos.clone();
    assert.ok(tick(true,1/hz).includes('surface'));
    assert.ok(e.chasing && e.pos.distanceTo(start) <= 9.81/hz);
    const grace = e.reaction;
    for (let j=0; j<6; j++) {
      assert.ok(tick(false,1/hz).includes('lost'));
      const events = tick(true,1/hz);
      assert.ok(events.includes('surface') && !events.includes('caught'));
      assert.ok(e.reaction < grace);
    }
    let caught = false;
    for (let j=0; j<2*hz && !caught; j++) caught = tick(true,1/hz).includes('caught');
    assert.ok(caught);
    e.reset(level);
    assert.ok(!e.disturbed && !e.landed && !e.bank && !e.progress);
  }
});

test('중반까지 마른 타일에서 멈추고 다시 물길을 돈다', () => {
  for (const phase of [0, .5, .799]) {
    const { e, level, tick } = pool();
    e.progress = phase;
    tick(true);
    let stopped=false, resumed=false;
    for (let j=0;j<120;j++) {
      const events = tick(false);
      assert.ok(!events.includes('caught') && !events.includes('climb'));
      assert.ok(e.mesh.visible && e.active && !e.chasing && e.proximity()===0);
      assert.ok(level.isWaterAt(e.pos.x,e.pos.z));
      if (e.rest > .3) stopped = true;
      if (stopped && !e.bank && e.travel>0) resumed = true;
    }
    assert.ok(stopped && resumed);
  }
});

test('마지막 기슭은 후퇴해도 한 번만 넘어오고 동작 중에는 잡히지 않는다', () => {
  const { e, tick } = pool();
  e.progress = .8;
  tick(true);
  let hands=0, climbs=0, caught=false;
  for (let j=0;j<120 && !caught;j++) {
    const events=tick(false);
    if (events.includes('climb')) climbs++;
    if (e.climbT > 0 && events.includes('palm')) hands++;
    caught=events.includes('caught');
    if (caught) assert.ok(e.landed && !e.climbT);
    assert.equal(e.phase,2);
  }
  assert.deepEqual([hands,climbs,caught],[2,1,true]);
});
