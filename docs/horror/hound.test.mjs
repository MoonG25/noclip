// node --test docs/horror/hound.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Grid, OPEN, WALL } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { Level } from '../../src/world/level.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { Hound } from '../../src/entities/hound.js';
import { HoundHearing, intercept, relayPassage } from '../../src/entities/houndHearing.js';

const tex = new Proxy({}, { get: (o, k) => (o[k] ??= new THREE.Texture()) });
const materials = new MaterialLibrary({ get: (k) => tex[k] });

function field() {
  const grid = new Grid({ W: 6, H: 6, cell: 4, doorW: 1.3, wrap: false });
  grid.edges.fill(OPEN, 0, -1);

  return Object.assign(Object.create(Level.prototype), {
    grid,
    W: 6,
    H: 6,
    S: 4,
    colliders: new ColliderGrid(grid),
    items: [],
    layout: { entityCell: 14, spawn: 21, exitFace: 0 },
    theme: LEVELS[0],
  });
}

function fixture(have = 2) {
  const level = field(),
    h = new Hound(materials);
  level.exit = { x: 2, z: 2, unlocked: have === 3 };
  h.reset(level);
  h.pauseT = 3;
  const world = { level, player: { pos: new THREE.Vector3(21, 0, 21) }, time: 0, have };
  const step = (dt = 0.05) => {
    world.time += dt;
    return h.update(dt, world);
  };
  const wait = (n) => Array.from({ length: n }, () => step().slice()).flat();
  return { level, h, world, step, wait };
}

test('첫 25초와 근접 스폰 보호, 기본 속도와 청각 유지', () => {
  const { h, wait, world, level } = fixture(0);
  assert.deepEqual(
    [h.cfg.sight, h.cfg.wander, h.cfg.investigate, h.cfg.chase, h.cfg.hearing],
    [0, 1.2, 2.8, 5.2, 1.3],
  );
  wait(499);
  assert.equal(h.hear(10, 11, 17, level, 'step'), false);
  world.player.pos.set(10, 0, 11);
  wait(100);
  assert.equal(h.active, false);
  world.player.pos.set(21, 0, 21);
  assert.ok(wait(1).includes('awake'));
  assert.equal(h.hearing.count, 0);
});

test('작은 발자국은 끊기면 잊고, 이어져도 첫 방만 조사한다', () => {
  const { h, world, level, wait } = fixture();
  h.active = true;
  h.trail.time = 10;
  h.pauseT = 8;
  wait(1);
  const faint = (x) => h.hear(x, 10, 2.04, level, 'step');
  assert.equal(faint(15.9), false);
  wait(19);
  for (const x of [15.9, 15.2, 14.5]) {
    assert.equal(faint(x), false);
    wait(11);
  }
  assert.equal(faint(13.8), true);
  assert.deepEqual(h.investigate, { x: 14, z: 10 });
  assert.equal(h.state, 'investigate');
  assert.equal(h.huntTarget, null);
  assert.ok(wait(1).includes('claw'));
  world.player.pos.set(20, 0, 2);
  assert.deepEqual(
    wait(110).filter((e) => e === 'chase'),
    [],
  );
  assert.equal(h.state, 'search');
  assert.ok(h.trail.sites.length || h.trail.watch);
  assert.equal(h.hearing.probe, 0);
  h.hear(10, 10, 11);
  assert.equal(h.state, 'chase');
  assert.deepEqual(h.huntTarget, { x: 10, z: 10 });
});

test('막다른 벽 너머 긴 우회로와 끊긴 약음은 위치를 드러내지 않는다', () => {
  const { level, h } = fixture(3);
  for (let y = 0; y < 5; y++) level.grid.setEdge(level.grid.index(2, y), 0, WALL);
  const ear = new HoundHearing();
  for (let i = 0; i < 6; i++) {
    ear.update(0.55, level, 3);
    assert.equal(ear.faint(level, h.pos, 14, 10 + i * 0.4, 2.04, 4, false), undefined);
  }
  assert.equal(ear.echo, null);
});

test('마지막 퓨즈 이후 문 근처의 반복음만 한 박자 일찍 알아챈다', () => {
  const { level, h } = fixture(3);
  const probe = (unlocked) => {
    const ear = new HoundHearing();
    level.exit = { x: 20, z: 10, unlocked };
    for (const x of [16.7, 16, 15.3]) {
      ear.update(0.55, level, 3);
      const at = ear.faint(level, h.pos, x, 10, 2.04, x - 10, true);
      if (at) return at;
    }
  };
  assert.equal(probe(false), undefined);
  assert.deepEqual(probe(true), { x: 18, z: 10 });
});

test('계전기 한 번에 한 번만 접근하고 문까지 세 칸을 남긴다', () => {
  const { h, level, wait, world } = fixture(3);
  h.active = true;
  world.player.pos.set(2, 0, 18);
  h.pos.set(22, 0, 22);
  h.trail.time = 9;
  h.pauseT = 5;
  const target = relayPassage(level, h.pos, level.exit);
  assert.equal(level.grid.distances(0)[level.grid.cellAt(target.x, target.z)], 3);
  assert.equal(relayPassage(level, target, level.exit), undefined);
  assert.equal(wait(31).filter((e) => e === 'relay').length, 1);
  assert.deepEqual(h.investigate, target);
  assert.equal(wait(340).includes('relay'), false);
  assert.ok(h.hearing.probe <= 0);
});

test('실제 질주 세 번에만 앞질러 가고 새 소리에는 즉시 예측을 버린다', () => {
  const { h, level, wait } = fixture();
  h.active = true;
  h.pos.set(18, 0, 10);
  wait(1);
  for (const x of [4, 5.75, 7.5]) {
    assert.equal(h.cutoff, null);
    if (h.foot) h.foot.age = 0.35;
    assert.ok(h.hear(x, 10, 17, level, 'step'));
  }
  assert.ok(h.cutoff.x > h.lead.x);
  assert.deepEqual(h.huntTarget, { x: 7.5, z: 10 });
  assert.equal(intercept(level, h.pos, h.foot, [0, 0], h.lead), undefined);
  h.hear(15, 13, 11);
  assert.equal(h.cutoff, null);
  assert.deepEqual(h.huntTarget, { x: 15, z: 13 });
});

test('돌진 전에는 몸을 낮추고 아직 잡지 않는다. 재시작하면 자세와 기억이 초기화된다', () => {
  const { h, level, world, wait } = fixture(3);
  h.active = true;
  wait(1);
  world.player.pos.set(10, 0, 10.85);
  h.hear(10, 10.85, 17, level, 'step');
  const start = wait(8);
  assert.ok(start.includes('brace') && !start.includes('caught'));
  assert.ok(h.coil > 0.9 && h.hips.position.y < 0.85);
  assert.ok(wait(2).includes('spring'));
  h.reset(level);
  assert.equal(h.hearing.count + h.launch + h.rake + h.coil, 0);
  assert.equal(h.hearing.relay, null);
  assert.equal(h.trail.watch, null);
  assert.equal(h.cutoff, null);
});

test('작은 발자국 경고 직후 웅크리기는 통과하지만 큰 소리에는 곧바로 반응한다', () => {
  const { h, level, wait } = fixture();
  h.active = true;
  wait(1);
  h.hear(12, 10, 2.04, level, 'step');
  assert.equal(h.chasing, false);
  assert.ok(wait(1).includes('claw'));
  assert.equal(h.hear(11.5, 10, 2.04, level, 'step'), false);
  assert.equal(h.hear(11.5, 10, 17, level, 'step'), true);
  assert.equal(h.chasing, true);
  assert.equal(h.blindT, 0);
});

test('정면으로 계속 걷는 동안에는 매번 반응 유예가 생기지 않는다', () => {
  const { h, level, world, wait } = fixture(2);
  h.active = true;
  wait(1);
  world.player.pos.set(10, 0, 10.4);
  h.hear(10, 10.4, 7, level, 'step');
  const events = wait(8);
  assert.equal(events.includes('lost'), false);
  assert.equal(events.includes('caught'), false);
  h.hear(10, 10.6, 7, level, 'step');
  const next = wait(2);
  assert.ok(next.includes('caught'));
  assert.equal(next.includes('chase'), false);
});

test('갈림길 수색은 진행 방향부터 두 곳만 고르고 목표와 막힌 길은 피한다', () => {
  const { h, level, wait } = fixture(3);
  h.active = true;
  wait(1);
  h.heading = [3, 2];
  level.grid.setEdge(14, 1, WALL);
  level.items.push({ x: 10, z: 14, type: 'fuse' });
  h._goSearch([2, 2], 9, 1);
  assert.deepEqual(
    h.trail.sites.map((v) => v.cell),
    [15, 8],
  );
  assert.deepEqual(h._firstSearch([1, 2]), [3, 2]);
  assert.deepEqual(h.trail.watch, { x: 14, z: 10 });
  h.hear(8, 10, 11);
  assert.equal(h.trail.watch, null);
});

test('포획할 수 없는 벽 너머에 멈추면 추격을 풀고 재수색한다', () => {
  const { h, level, world, wait } = fixture();
  h.active = true;
  wait(1);
  world.player.pos.set(12.28, 0, 10);
  h.pos.set(11.72, 0, 10);
  level.grid.setEdge(14, 0, WALL);
  h.hear(12.28, 10, 11);
  assert.ok(!wait(18).includes('caught'));
  h.hear(14, 10, 11);
  h._move = () => false;
  const events = wait(42);
  assert.equal(events.includes('caught'), false);
  assert.ok(events.includes('lost'));
  assert.equal(h.state, 'search');
  assert.equal(h.pos.x, 11.72);
});

test('회로음을 좇던 중 먼 걸음 하나는 조사로 끝나고 두 번째로 확인하면 추격한다', () => {
  const { h, level, wait } = fixture(3);
  h.active = true;
  wait(1);
  h._probe({ x: 18, z: 10 }, 12, []);
  assert.ok(h.hear(19, 10, 7.14, level, 'step'));
  assert.equal(h.state, 'investigate');
  assert.equal(h.hearing.probe, 0);
  assert.equal(h.huntTarget, null);
  wait(8);
  assert.ok(h.hear(18, 10, 7.14, level, 'step'));
  assert.ok(h.chasing);
});

test('손톱 경고 뒤 가까운 두 발이 이어져야 확신하며 한 박자 쉬면 놓친다', () => {
  for (const pause of [false, true]) {
    const { h, level, wait } = fixture(2);
    h.active = true;
    wait(1);
    const step = (x) => h.hear(x, 10, 2.04, level, 'step');
    assert.ok(step(12.4));
    assert.ok(wait(pause ? 21 : 12).includes('claw'));
    assert.equal(step(11.65), false);
    wait(12);
    assert.equal(step(10.9), !pause);
    assert.equal(h.chasing, !pause);
    assert.equal(h.softBeat, null);
  }
});

test('30, 60, 120Hz에서 첫 쇄도 신호는 동일한 반응 시간에 한 번만 난다', () => {
  for (const fps of [30, 60, 120]) {
    const { h, level, step } = fixture(2);
    h.active = true;
    step();
    h.hear(17, 10, 17, level, 'step');
    const signals = [];
    for (let i = 1; i <= fps; i++) {
      const events = step(1 / fps);
      if (events.includes('spring')) signals.push(i / fps);
      if (i / fps < 0.48) assert.equal(h.travel, 0);
    }
    assert.equal(signals.length, 1);
    assert.ok(Math.abs(signals[0] - 0.48) <= 1 / fps);
  }
});
