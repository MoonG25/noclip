import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Texture } from 'three';
import { Player } from '../../src/player/player.js';
import { Blueprint, pt, along, floorAt, D } from '../../src/house/map.js';
import { Resident } from '../../src/house/hunt.js';
import { WaxHunt } from '../../src/house/wax.js';
import { waxModels } from '../../src/house/waxModels.js';

function stage() {
  const map = new Blueprint(1996), camera = new PerspectiveCamera(70, 16 / 9, 0.03, 100);
  const player = new Player(camera);
  player.reset(14, 29, 0);
  player.pos.f = 0;
  player.flashOn = true;
  const level = {
    grid: map.grid, theme: { wallH: 8 }, groundAt: () => floorAt(player.pos),
    isWaterAt: () => false, colliders: map.grids[0],
  };
  const events = [];
  const wax = new WaxHunt(map, null, (id, p) => events.push([id, { ...p }]));
  let frame = 0;
  function tick() {
    const noise = player.update(1 / 60, ++frame / 60, level);
    return wax.update(player, camera, noise);
  }
  return { map, camera, player, level, wax, events, tick };
}
const posture = f => [f.pos.x, f.pos.z, f.pos.f, f.pose, f.yaw, f.stride];

test('05 · distant servants retain their pose at reduced cost and disappear in dense fog', () => {
  const { wax, camera } = stage(), root = new Group();
  const build = waxModels(root, 32, new Texture());
  for (const figure of wax.figures.slice(0, 5)) {
    const draw = build(figure), lod = root.children.at(-1);
    const count = d => {
      camera.position.copy(lod.position);
      camera.position.z += d;
      camera.updateMatrixWorld();
      lod.update(camera);
      let triangles = 0;
      lod.traverseVisible(o => { if (o.isMesh) triangles += o.geometry.index.count / 3; });
      return triangles;
    };
    for (const pose of [0, 1, 2]) {
      figure.pose = pose;
      draw();
      root.updateMatrixWorld();
      const near = count(2), far = count(14);
      assert.ok(near > 0 && far > 0 && far < near * 0.1);
      assert.equal(count(36), 0);
    }
  }
});

test('05 · dormancy, local hinge response, staggered joints and a fresh tape', () => {
  const { map, wax, events, tick } = stage();
  const start = wax.figures.map(posture);
  assert.ok(wax.figures.every(f => map.clear(f.pos, f.pos, 0.32)));
  for (let i = 0; i < 90; i++) tick();
  assert.deepEqual(wax.figures.map(posture), start);
  assert.equal(events.length, 0);
  wax.awaken();
  assert.ok(wax.figures.every(f => f.active));
  const hunting = wax.figures.filter(f => f.path.length);
  assert.ok(hunting.length && hunting.length < wax.figures.length);
  assert.ok(hunting.every(f => f.pos.f === map.room.f));
  for (let i = 0; i < 40; i++) {
    wax.awaken();
    assert.equal(tick(), undefined);
  }
  assert.equal(events.filter(([name]) => name === '관절').length, 4);
  assert.ok(hunting.some(f => f.stride > 0));
  const retry = new WaxHunt(new Blueprint(1996), null);
  assert.deepEqual(retry.figures.map(posture), start);
  assert.equal(retry.awake, false);
});

test('05 · Q rotates the actual beam, holding two wax figures behind a moving player', () => {
  const { player, wax, tick } = stage();
  const pair = wax.figures = wax.figures.slice(1, 3);
  pair[0].pos = pt(13.46, 31.5);
  pair[1].pos = pt(14.54, 31.5);
  player.keys.add('KeyQ');
  for (let i = 0; i < 15; i++) tick();
  const start = pair.map(posture);
  player.keys.add('KeyW');
  wax.awaken();
  for (let i = 0; i < 45; i++) assert.equal(tick(), undefined);
  assert.ok(player.pos.z < 28 && pair.every(f => f.observed));
  assert.deepEqual(pair.map(posture), start);
  player.keys.clear();
  for (let i = 0; i < 30; i++) tick();
  assert.ok(pair.every(f => !f.observed && f.stride > 0 && f.pose !== 0));
});

test('05 · pursuing figures queue at a doorway without displacing a frozen figure', () => {
  const { player, wax, tick } = stage();
  const queue = wax.figures = wax.figures.slice(1, 4);
  player.flashOn = false;
  wax.awaken();
  for (const [i, f] of queue.entries()) f.pos = pt(14, 25 - 1.5 * i);
  for (let i = 0; i < 50; i++) {
    assert.equal(tick(), undefined);
    assert.ok(queue.every((f, j) => !j || D(f.pos, queue[j-1].pos) >= 0.82));
  }
  assert.ok(queue.every(f => f.stride > 0));
  player.flashOn = true;
  const held = posture(queue[0]);
  for (let i = 0; i < 30; i++) assert.equal(tick(), undefined);
  assert.deepEqual(posture(queue[0]), held);
});

test('05 · nearby light requires a clear ray and there is no attack on the last observed contact frame', () => {
  const { map, player, wax, tick } = stage();
  const f = wax.figures[1];
  wax.figures = [f];
  f.pos = pt(14, 28.26);
  f.yaw = 0;
  player.flashOn = false;
  wax.awaken();
  map.lamps = [{ x: 14, y: 2.8, z: 28, r: 3 }];
  for (let i = 0; i < 60; i++) assert.equal(tick(), undefined);
  assert.ok(f.observed && !f.stride);
  map.lamps = [{ x: 14, y: 5.4, z: 28, r: 5 }];
  for (let i = 0; i < 20; i++) assert.equal(tick(), undefined);
  assert.ok(!f.observed && f.reach === 20);
  player.flashOn = true;
  const start = posture(f);
  for (let i = 0; i < 30; i++) assert.equal(tick(), undefined);
  assert.ok(f.observed && f.reach === 0);
  assert.deepEqual(posture(f), start);
  player.flashOn = false;
  for (let i = 0; i < 20; i++) assert.equal(tick(), undefined);
  assert.equal(tick(), f);
});

test('05 · a closed wall panel blocks contact, vision and local footstep routing', () => {
  const { map, player, camera, wax } = stage();
  const f = wax.figures[1];
  wax.figures = [f];
  const { x, z } = map.doors.secret;
  f.pos = pt(x - 0.41, z);
  wax.awaken();
  f.path = [];
  player.pos.set(x + 0.41, 0, z);
  camera.position.copy(player.pos);
  camera.position.y = 1.62;
  camera.lookAt(x - 0.41, 1.6, z);
  player.flashlight.beam.intensity = 1;
  for (let i = 0; i < 60; i++) assert.equal(wax.update(player, camera, i % 12 ? 0 : 1), undefined);
  assert.ok(!f.observed && !f.reach && !f.stride);
  assert.equal(f.path.length, 0);
  map.unlock('secret');
  wax.update(player, camera, 0);
  assert.ok(f.observed);
});

test('05 · the resident sees across the court, loses a low head and predicts two different crossings', () => {
  const map = new Blueprint(1996);
  const e = new Resident(map);
  assert.ok(e.perceive(map.spawn, 0, 0).glass);
  assert.ok(!e.perceive(pt(14, 22), 1, 0).seen);
  assert.ok(!map.ray(along(pt(14, 22), 1.5), along(pt(14, 22, 1), 1.5), true));
  const headings = [-1, 1].map(s => {
    const enemy = new Resident(map);
    for (let i = 0; i < 25; i++) enemy.update(pt(14, 22 + s * i * 0.035), 0, 0);
    return enemy.goal.z;
  });
  assert.deepEqual(headings, [14, 30]);
  const door = map.doors.secret.approach;
  e.alert(door);
  for (let i = 0; i < 150 && D(e.pos, door) > 0.5; i++) e.update(pt(34, 5, -1), 1, 0);
  assert.ok(D(e.pos, door) < 0.5);
});

test('05 · resident hand cannot pass glass, a floor, table or stair rail', () => {
  const map = new Blueprint(1996);
  for (const [a, b] of [
    [pt(15.4, 22), pt(28.7, 22)],
    [pt(14, 22), pt(14, 22, 1)],
    [pt(11.5, 22), pt(8.6, 22)],
    [pt(16, 34), pt(17.1, 34, 2)],
  ]) {
    const enemy = new Resident(map);
    enemy.pos = a;
    enemy.yaw = Math.atan2(b.x - a.x, b.z - a.z);
    for (let i = 0; i < 64; i++) {
      enemy.age = i;
      assert.ok(!enemy.attack(b));
    }
  }
});

test('05 · resident attack windup, sidestep from exhaustion, miss and cooldown', () => {
  for (const dodge of [true, false]) {
    const { map, player, level } = stage(), enemy = new Resident(map);
    enemy.pos = pt(14, 27.7);
    enemy.yaw = 0;
    enemy.active = true;
    enemy.go('덮침');
    player.exhausted = true;
    player.stamina = 0;
    let hit = 0;
    for (let i = 1; i <= 63; i++) {
      if (dodge && i > 18) player.keys.add('KeyD');
      player.update(1 / 60, i / 60, level);
      if (enemy.update(player.pos, 0, 0)) {
        hit = i;
        break;
      }
    }
    if (dodge) {
      assert.equal(hit, 0);
      assert.equal(enemy.state, '헛손질');
      for (let j = 0; j < 53; j++) enemy.update(player.pos, 0, 0);
      assert.equal(enemy.state, '헛손질');
    } else assert.ok(hit >= 48 && hit < 63);
  }
});
