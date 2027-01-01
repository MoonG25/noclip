// node --test docs/horror/porcelain.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Doll } from '../../src/entities/doll.js';
import { Player } from '../../src/player/player.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { classrooms } from '../../src/data/levels/classrooms.js';
import { Level } from '../../src/world/level.js';
import { Grid, DOOR, OPEN } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { Fixtures } from '../../src/world/fixtures.js';

function classroom() {
  const grid = new Grid({ ...classrooms, W: 7, H: 7 });
  grid.edges.fill(OPEN, 0, -1);
  const fixtures = new Fixtures(grid);
  fixtures.brightness.fill(0);
  const level = Object.assign(Object.create(Level.prototype), {
    grid, fixtures, lamps: fixtures.lamps, theme: classrooms, W: grid.W, H: grid.H, S: grid.S,
    items: [], colliders: new ColliderGrid(grid),
    layout: { entityCell: 9, exitFace: 0, water: new Uint8Array(grid.size) },
  });
  const maps = {};
  const doll = new Doll(new MaterialLibrary({ get: key => maps[key] ??= new THREE.Texture() }));
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, .05, 80);
  const player = new Player(camera);
  function start(hz, gap = .72) {
    doll.reset(level);
    doll.active = true;
    doll.pos.set(6, 0, 10);
    player.reset(6 + gap, 10, Math.PI / 2);
    player.configure({});
    player.flashlight.exposure = 1;
    player.flashlight.battery = 100;
    player.flashOn = true;
    let frame = 0;
    return () => {
      const time = frame++ / hz;
      player.update(1 / hz, time, level);
      return doll.update(1 / hz, { level, camera, player, time, glitch: 0 });
    };
  }
  return { level, player, doll, camera, start };
}

function pose(doll) {
  doll.mesh.updateMatrixWorld(true);
  return [doll.body, doll.head, ...doll.eyes, ...doll.wrists, doll.latch]
    .flatMap(joint => joint.matrixWorld.toArray());
}

test('13% 배터리와 근거리 자동 노출에서도 응시하면 움직이거나 잡지 않는다', () => {
  const { level, player, doll, start } = classroom();
  // 인형 뒤의 벽이 손전등 자동 노출을 낮춘다. 빛의 세기는 직접 주입하지 않는다.
  level.colliders.add(4.9, 9.5, 5.1, 10.5);
  for (const hz of [20, 30, 60]) for (const reduceFlash of [false, true]) {
    const step = start(hz);
    player.configure({ reduceFlash });
    player.flashlight.battery = 13;
    let dim = false, held;
    for (let i = 0; i < hz * 4; i++) {
      const events = step();
      dim ||= player.flashlight.intensity < 5;
      assert.ok(doll.observed && !doll.travel && !events.includes('caught'), `${hz}Hz, frame ${i}`);
      held ??= pose(doll);
      assert.deepEqual(pose(doll), held);
    }
    assert.equal(dim, !reduceFlash);
    player.flashlight.battery = 0;
    step();
    assert.ok(!player.flashOn && !doll.observed && doll.travel > 0);
  }
});

test('형광등만 켰을 때 화면 양쪽 끝의 인형은 멈추고 시야 밖에서는 움직인다', () => {
  const { level, player, doll, camera, start } = classroom();
  level.fixtures.brightness[level.grid.cellAt(6, 10)] = 1;
  const slope = camera.aspect * Math.tan(camera.fov * Math.PI / 360);
  for (const side of [-1, 1]) {
    const step = start(30, 4);
    player.flashOn = false;
    player.yaw += side * Math.atan(.98 * slope);
    for (let i = 0; i < 30; i++) {
      step();
      assert.ok(doll.observed && !doll.travel);
    }
    player.yaw = Math.PI / 2 + side * Math.atan(1.3 * slope);
    step();
    assert.ok(!doll.observed && doll.travel > 0);
  }
});

test('인형을 계속 비추면 주변 형광등이 깜박여도 자세는 바뀌지 않는다', () => {
  const { level, player, doll, start } = classroom();
  const step = start(30, 4);
  const lamp = level.grid.cellAt(6, 10);
  level.fixtures.brightness[lamp] = 1;
  step();
  const held = pose(doll);
  for (const brightness of [.05, 1, .08, 1, 0]) {
    level.fixtures.brightness[lamp] = brightness;
    for (let i = 0; i < 6; i++) {
      const events = step();
      assert.ok(doll.observed && !doll.travel && !events.includes('ratchet'));
      assert.deepEqual(pose(doll), held);
    }
  }
  player.flashlight.toggle();
  step();
  assert.ok(!doll.observed && doll.travel > 0);
});

test('문틀 뒤에서는 멈추지 않고, 문틈으로 다시 비추는 순간 관절음은 한 번만 난다', () => {
  const { level, player, doll, start } = classroom();
  level.grid.setEdge(level.grid.cellAt(6, 10), 0, DOOR);
  const step = start(30, 4);
  player.pos.z = 11.5;
  player.yaw = Math.atan2(4, 1.5);
  step();
  assert.ok(!doll.los && !doll.observed);
  player.pos.z = 10;
  player.yaw = Math.PI / 2;
  let stops = 0;
  for (let i = 0; i < 30; i++) {
    if (step().includes('ratchet')) stops++;
    assert.ok(doll.observed && !doll.travel);
  }
  assert.equal(stops, 1);
});

test('초근접에서 시선을 뗀 뒤 회전을 시작할 수 있는 마지막 프레임을 찾는다', t => {
  const { player, doll, start } = classroom();
  const offset = .76;
  for (const hz of [20, 30, 60]) {
    // 1초간 비춘 뒤 빛이 벗어난 프레임이 T₁. 다음 프레임부터 입력을 한 틱씩 늦춘다.
    // 복귀 속도는 기본 감도에서 창 끝에 커서를 둔 경우와 같은 2.65 rad/s.
    function attempt(delay) {
      const step = start(hz);
      for (let i = 0; i < hz; i++) step();
      player.look(offset / .0022, 0, .0022);
      step();
      assert.ok(!doll.observed && doll.releaseT > 0 && doll.travel > 0);
      for (let frame = 1; frame <= hz; frame++) {
        if (frame >= delay) player.look(-Math.min(2.65 / hz, Math.PI / 2 - player.yaw) / .0022, 0, .0022);
        if (step().includes('caught')) return frame;
      }
      assert.ok(doll.observed && !doll.travel);
      return null;
    }
    let firstMiss = 1;
    while (firstMiss <= hz && attempt(firstMiss) === null) firstMiss++;
    assert.ok(firstMiss > 1 && firstMiss <= hz);
    const caught = attempt(firstMiss);
    assert.equal(caught, attempt(Infinity));
    assert.ok(caught > firstMiss && caught >= .18 * hz && caught < .18 * hz + 1);
    assert.equal(attempt(firstMiss - 1), null);
    t.diagnostic(`${hz}Hz · T₁=0 · 마지막 성공 ${firstMiss - 1}틱 · 첫 실패 ${firstMiss}틱 · 포획 ${caught}틱`);
  }
});
