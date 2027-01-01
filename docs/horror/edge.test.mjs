// node --test docs/horror/edge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Grid } from '../../src/world/grid.js';
import { Fixtures } from '../../src/world/fixtures.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { Level } from '../../src/world/level.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { station } from '../../src/data/levels/station.js';
import { classrooms } from '../../src/data/levels/classrooms.js';
import { Molt } from '../../src/entities/smiler.js';
import { Doll } from '../../src/entities/doll.js';
import { startHunt } from '../../src/horror/creatures/moltHunt.js';
import { MoltShortcut, preferDarkBend, roundCorner } from '../../src/horror/creatures/moltShortcut.js';

function floor(theme = station) {
  const grid = new Grid({ W: 7, H: 7, cell: 4, doorW: 1.2 });
  grid.edges.fill(0, 0, -1);
  const fixtures = new Fixtures(grid);
  if (theme === classrooms) fixtures.brightness.fill(0);
  return Object.assign(Object.create(Level.prototype), {
    grid, fixtures, lamps: fixtures.lamps, theme, W: 7, H: 7, S: 4, items: [],
    colliders: new ColliderGrid(grid), layout: { entityCell: 9, exitFace: 0 }, goalTotal: 3,
  });
}

const maps = {};
const materials = new MaterialLibrary({ get: key => maps[key] ??= new THREE.Texture() });
const camera = new THREE.PerspectiveCamera(72, 16 / 9, .05, 80);
const player = { pos: new THREE.Vector3(), crouch: 0, flashOn: false, flashlight: { intensity: 30 } };

function step(e, dt, time, have = 0) {
  camera.position.set(player.pos.x, 1.6, player.pos.z);
  camera.lookAt(e.pos.x, 1.6, e.pos.z);
  return e.update(dt, { level: e.level, player, camera, time, have, glitch: 0 });
}

test('인형은 오래 응시한 뒤 초근접에서만 한 번 유예한다. 재응시하면 즉시 정지한다', () => {
  const e = new Doll(materials), level = floor(classrooms);
  for (const hz of [20, 30, 60]) {
    const dt = 1 / hz;
    e.reset(level);
    assert.equal(e.releaseUsed, false);
    e.active = true;
    e.pos.set(6, 0, 10);
    player.pos.set(6.72, 0, 10);
    player.flashOn = true;
    for (let i = 0; i < hz; i++) {
      assert.ok(!step(e, dt, i * dt).includes('caught'));
      assert.ok(e.observed && !e.travel);
    }
    player.flashOn = false;
    assert.ok(!step(e, dt, 1).includes('caught'));
    assert.ok(e.releaseT > 0 && e.travel > 0);
    player.flashOn = true;
    for (let i = 1; i < hz / 2; i++) {
      assert.ok(!step(e, dt, 1 + i * dt).includes('caught'));
      assert.ok(e.observed && !e.travel);
    }
    player.flashOn = false;
    assert.ok(step(e, dt, 1.5).includes('caught'));
    player.pos.x = 10;
    step(e, dt, 1.6);
    assert.ok(!e.releaseUsed);
  }
});

test('짧은 섬광이나 먼 거리에는 유예가 없고, 응시 해제 후 0.18초가 지나면 다시 잡는다', () => {
  const e = new Doll(materials);
  for (const hz of [20, 30, 60]) for (const [duration, gap] of [[.1,.72],[.6,2],[.6,.72]]) {
    e.reset(floor(classrooms));
    e.active = true;
    e.state = 'chase';
    e.pos.set(6, 0, 10);
    player.pos.set(6 + gap, 0, 10);
    player.flashOn = true;
    for (let i = 0; i < duration * hz; i++) step(e, 1/hz, i/hz);
    player.flashOn = false;
    let caught;
    for (let i = 0; i < hz; i++) {
      if (step(e, 1/hz, duration+i/hz).includes('caught')) { caught = i/hz; break; }
    }
    if (gap > 1.15) assert.equal(e.releaseUsed, false);
    else if (duration < .25) assert.equal(caught, 0);
    else assert.ok(caught >= .18 && caught < .18 + 1/hz);
  }
});

test('허물은 새 매복 지점에서 한 번 웃고, 불빛 밖에 나간 직후에만 반응할 틈을 준다', () => {
  const e = new Molt(materials);
  player.flashOn = false;
  for (const hz of [20, 30, 60]) {
    const l = floor();
    l.fixtures.restore(l.grid.index(3,3));
    e.reset(l);
    assert.ok(!e.edgeSpent && !e.edgeGrace);
    e.active = true;
    e.pos.set(10, 0, 14);
    let laughs = 0;
    for (let i = 0; i < hz*6; i++) {
      const s = i/hz;
      const offset = Math.min(1.45, Math.max(0,s-.75)*2.4, Math.max(0,2.75-s)*2.4) +
        Math.min(1.45, Math.max(0,s-2.8)*2.4);
      player.pos.set(14, 0, 14+offset);
      const ev = step(e, 1/hz, s);
      if (ev.includes('edgeLaugh')) {
        assert.ok(e.lurking && e.pos.z > 16);
        laughs++;
      }
      assert.ok(!ev.includes('caught'));
    }
    assert.equal(laughs, 1);
    player.pos.z = 16.1;
    for (let i = 0; i < .4*hz; i++) {
      if (i >= .18*hz) player.pos.z = 15.9;
      assert.ok(!step(e, 1/hz, 6+i/hz).includes('caught'));
    }
    assert.ok(e.edgeSpent);
    for (let i = 0; i < hz; i++) step(e, 1/hz, 6.4+i/hz);
    player.pos.z = 16.1;
    assert.ok(step(e, 1/hz, 7.4).includes('caught'));
  }
});

test('탈피 뒤 옆길을 고르고, 멈춤·반전·시야 단절에 취소한다. 출구와 차단기를 피한다', () => {
  for (const cause of ['stop','reverse','wall','cross','exit','breaker','light']) {
    const l = floor(), m = new MoltShortcut();
    const e = { pos: {x:6,z:6}, dist:8, los:true, path:[] };
    const side = l.grid.index(2,2);
    if (cause === 'exit') l.layout.exitFace = side*4;
    if (cause === 'breaker') l.items.push({type:'breaker',cell:side});
    if (cause === 'light') l.fixtures.restore(side);
    for (let i = 0; i <= 6; i++) m.follow(e, l, {x:14,z:6+i*.2}, .05);
    if (['exit','breaker','light'].includes(cause)) {
      assert.equal(m.route, null);
      continue;
    }
    assert.ok(m.route);
    if (cause === 'cross') {
      const route = m.route;
      for (let i = 7; i <= 13; i++) assert.equal(m.follow(e,l,{x:14,z:6+i*.2},.05),route);
      m.follow(e,l,{x:14,z:8.4},.05);
      assert.equal(m.route, null);
      continue;
    }
    if (cause === 'wall') e.los = false;
    m.follow(e, l, {x:14,z:cause==='reverse'?7:7.2}, .05);
    assert.equal(m.route, null);
  }
});

test('같은 방향에서 본 회전만 기억하고, 탈피가 끝나기 전이나 마지막 차단기 뒤에는 우회하지 않는다', () => {
  const l = floor(), e = new Molt(materials);
  e.reset(l);
  startHunt(e);
  e.pos.set(6,0,6);
  player.pos.set(14,0,6);
  step(e, .05, 0, 2);
  assert.equal(e.shortcut.sample, null);
  e.peel = 1;
  e.state = 'chase';
  e.los = true;
  e.dist = 8;
  const m = e.shortcut;
  const view = (x,z) => m.follow(e, l, {x,z}, .05);
  for (let i = 0; i <= 12; i++) view(11.8+i*.2,6);
  for (let i = 1; i <= 12; i++) view(14.2,6+i*.2);
  assert.equal(m.turns.size, 1);
  e.los = false;
  view(0,0);
  e.los = true;
  for (let i = 0; i < 70; i++) view(11.6,6);
  for (let i = 0; i <= 5; i++) view(11.8+i*.2,6);
  assert.equal(m.route?.dir, 2);
  const ev = step(e, .05, 5, 3);
  assert.ok(ev.includes('stall') && e.reaction >= 2.3 && !m.route && !e.travel);
  e.reset(l);
  assert.equal(e.shortcut, null);
});

test('허물은 같은 거리에서 어두운 통로를 고르되 변압기가 막으면 원래 길로 간다', () => {
  const l = floor(), e = { pos: { x: 6, z: 6 }, path: [[2,1],[2,2]] };
  l.fixtures.restore(l.grid.index(2, 1));
  preferDarkBend(e, l, 1, 1);
  assert.deepEqual(e.path[0], [1,2]);
  l.colliders.addBox(6, 8, .6, .6);
  e.path[0] = [2,1];
  preferDarkBend(e, l, 1, 1);
  assert.deepEqual(e.path[0], [2,1]);
});

test('모퉁이 양쪽이 열렸을 때만 안쪽으로 돈다', () => {
  const l = floor(), e = { pos:{x:6,z:6},dist:7,shortcut:new MoltShortcut(),path:[[2,1],[2,2]] };
  assert.ok(roundCorner(e,l).z > 6);
  e.shortcut = new MoltShortcut();
  l.colliders.add(7.8,6.4,8.2,8);
  assert.ok(!roundCorner(e,l));
  l.colliders = new ColliderGrid(l.grid);
  l.fixtures.restore(9);
  assert.ok(!roundCorner(e,l));
});
