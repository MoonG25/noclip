import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Texture } from 'three';
import { findTarget, promptFor } from '../../src/game/interaction.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { Level } from '../../src/world/level.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { Grid } from '../../src/world/grid.js';
import { Works } from '../../src/scale/works.js';
import { Scale } from '../../src/scale/session.js';

test('01 · 같은 자리에서 내려다보면 열쇠, 고개를 들면 쪽지를 고른다', () => {
  const maps = {};
  const level = new Level(LEVELS[1], 285382423, new MaterialLibrary({ get: k => maps[k] ??= new Texture() }));
  try {
    const key = level.items.find(i => i.type === 'key');
    const note = level.items.find(i => i.type === 'note' && Math.hypot(i.x - key.x, i.z - key.z) < 1);
    const camera = new PerspectiveCamera();
    for (const height of [1.62, 1.02]) {
      camera.position.set(key.x, height, key.z);
      camera.rotation.set(-1.45, 0, 0, 'YXZ');
      const target = findTarget(level, camera);
      assert.equal(target === key, true);
      assert.equal(promptFor(target, { level }), '[E] 열쇠 줍기');
      camera.lookAt(note.object.position);
      assert.equal(findTarget(level, camera) === note, true);
    }
    camera.rotation.set(0, 0, 0);
    assert.equal(findTarget(level, camera) === key, true);
    key.take();
    assert.equal(findTarget(level, camera) === note, true);
  } finally {
    level.dispose();
  }
});

function room() {
  const grid = new Grid({ W: 3, H: 3, cell: 4, doorW: 1.2 });
  const camera = new PerspectiveCamera();
  camera.position.set(6, 1.62, 6);
  const level = { grid, items: [], exit: { kind: 'door', x: 6, z: 9 } };
  const add = (type, x, y, z) => {
    const item = { type, x, z, object: { position: { y } } };
    level.items.push(item);
    return item;
  };
  return { camera, level, add, pick: () => findTarget(level, camera) };
}

test('00 · 비상구 근처에서도 겨냥한 퓨즈를 줍고, 뒤쪽 쪽지 대신 문을 조작한다', () => {
  const { level, camera, add, pick } = room();
  level.exit.z = 4.45;
  const fuse = add('fuse', 7.6, .25, 6);
  add('note', 6, 1.45, 6.45);
  camera.lookAt(7.6, .25, 6);
  assert.equal(pick(), fuse);
  camera.lookAt(6, 1.1, 4.45);
  assert.equal(pick(), level.exit);
  level.exit.unlocked = true;
  assert.equal(promptFor(pick(), { level }), '[E] 비상구 열기');
  level.exit.z = 4.29;
  assert.equal(pick().type, 'note');
});

test('02 · 테이프와 건전지의 순서를 바꿔도 시선에 따라 고른다', () => {
  const { level, camera, add, pick } = room();
  level.exit.kind = 'light';
  level.exit.z = 6;
  const tape = add('tape', 6, .31, 4.1);
  const battery = add('battery', 6.42, .25, 5.75);
  for (let i = 0; i < 2; i++) {
    camera.lookAt(6, .31, 4.1);
    assert.equal(pick(), tape);
    camera.lookAt(6.42, .25, 5.75);
    assert.equal(pick(), battery);
    level.items.reverse();
  }
});

test('03 · 벽과 거리 제한 및 근접 조작은 그대로 적용한다', () => {
  const { camera, add, pick } = room();
  const breaker = add('breaker', 6, 1.45, 3.9);
  camera.lookAt(6, 1.45, 3.9);
  assert.equal(pick(), null); // 닫힌 셀 경계
  breaker.z = 4.1;
  assert.equal(pick(), breaker);
  breaker.taken = true;
  const water = add('water', 6, -1.7, 6);
  camera.lookAt(6, -1.7, 6);
  assert.equal(pick(), null);
  water.object.position.y = .25;
  water.z = 7.11;
  camera.lookAt(6, 1.62, 5);
  assert.equal(pick(), null);
  water.z = 7.09;
  assert.equal(pick(), water);
});

test('05 · 가까운 옆 다이얼이나 서랍보다 조준한 조작부를 선택한다', () => {
  const w = new Works(1996);
  const player = { pos: {}, pitch: 0 };
  const level = Object.assign(Object.create(Scale.prototype), { game: { player }, w });
  function point(x, z, target) {
    player.pos = { x, z };
    player.yaw = Math.atan2(x - target.x, z - target.z);
    assert.equal(level.nearest(), target);
  }
  w.done.A = w.done.B = true;
  w.build();
  const dials = w.controls.filter(k => k.kind === 'dial');
  for (const k of dials.slice(0, 2)) point(41.71, 65.11, k);
  w.done.D = w.done.F = true;
  w.build();
  for (const kind of ['set', 'pull']) {
    point(40.30, 20.29, w.controls.find(k => k.id === 'L' && k.kind === kind));
  }
});
