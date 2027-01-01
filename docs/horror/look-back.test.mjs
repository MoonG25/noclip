import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { Player } from '../../src/player/player.js';
import { Grid } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { guide } from '../../src/game/guidance.js';

function rig(wet = false) {
  const grid = new Grid({ W: 16, H: 16, cell: 4, doorW: 2 });
  const level = {
    grid, colliders: new ColliderGrid(grid), theme: { wallH: 4 },
    groundAt: () => 0, isWaterAt: () => wet,
  };
  const p = new Player(new PerspectiveCamera());
  p.reset(32, 32, 0);
  let time = 0;
  function run(frames, ...keys) {
    p.keys.clear();
    for (const key of keys) p.keys.add(key);
    const steps = [];
    while (frames--) {
      const sound = p.update(1 / 60, time += 1 / 60, level);
      if (sound) steps.push(sound);
    }
    return steps;
  }
  return { level, p, run };
}

test('뒤로 달릴 때도 전방과 속도, 발소리, 체력 소모와 물속 감속이 같다', () => {
  for (const wet of [true, false]) {
    const a = rig(wet), b = rig(wet);
    const steps = a.run(90, 'KeyW', 'ShiftLeft');
    assert.ok(steps.length && steps.every(v => v === 1));
    assert.deepEqual(b.run(90, 'KeyS', 'ShiftRight'), steps);
    assert.ok(b.p.sprinting && b.p.vel.y > 0);
    assert.ok(Math.abs(a.p.pos.z + b.p.pos.z - 64) < 1e-8);
    assert.equal(a.p.stamina, b.p.stamina);
    b.run(10, 'ArrowDown', 'KeyD', 'ShiftLeft');
    assert.ok(b.p.sprinting && b.p.vel.length() <= 5);
  }
});

test('Q와 마우스로 뒤를 둘러봐도 달리던 방향을 유지하고 V는 화면을 따른다', () => {
  const { p, level, run } = rig();
  p.pitch = .12;
  const hint = guide(level, p, [{ x: 32, z: 12 }], '출구');
  run(15, 'KeyW', 'ShiftLeft');
  const front = p.camera.getWorldDirection(new Vector3());
  assert.match(hint.read(), /↑ 앞/);
  run(15, 'KeyW', 'ShiftLeft', 'KeyQ');
  assert.match(hint.read(), /↓ 뒤/);
  assert.ok(p.camera.getWorldDirection(new Vector3()).dot(front) < -.95);
  p.look(300, 50, .002);
  run(15, 'KeyQ', 'KeyW', 'ShiftLeft');
  assert.ok(p.sprinting && p.vel.y < -4.9 && p.pos.x === 32);
  run(11, 'KeyW', 'ShiftLeft');
  assert.equal(p.yaw, 0);
  assert.equal(p.pitch, .12);
  assert.match(hint.read(), /↑ 앞/);
});

test('Q는 프레임률과 무관하게 연속 회전하며 달리는 거리와 체력이 같다', () => {
  for (const hz of [20, 30, 60, 144]) {
    const a = rig(), b = rig();
    for (const { p } of [a, b]) {
      p.keys.add('KeyW');
      p.keys.add('ShiftLeft');
    }
    for (const held of [true, false]) {
      if (held) a.p.keys.add('KeyQ');
      else a.p.keys.delete('KeyQ');
      for (let i = 1; i <= Math.ceil(hz * (held ? .22 : .17)); i++) {
        const prev = a.p.yaw;
        for (const { p, level } of [a, b]) p.update(1 / hz, i / hz, level);
        const turn = (a.p.yaw - prev) * (held ? 1 : -1);
        assert.ok(turn > 0 && turn < Math.PI / 2);
        assert.deepEqual(a.p.pos, b.p.pos);
        assert.equal(a.p.stamina, b.p.stamina);
      }
      assert.equal(a.p.yaw, held ? Math.PI : 0);
    }
  }
});

test('전환 도중 재입력과 복귀 중 조향을 기다리지 않는다', () => {
  const { p, run } = rig();
  p.configure({ comfort: true });
  run(6, 'KeyQ');
  const halfway = p.yaw;
  assert.equal(p.pitch, 0);
  run(1);
  assert.ok(p.yaw > 0 && p.yaw < halfway);
  const back = p.yaw;
  run(1, 'KeyQ');
  assert.ok(p.yaw > back && p.yaw < Math.PI);
  p.keys.delete('KeyQ');
  p.look(1, -.2, 1);
  run(1, 'KeyW', 'ShiftLeft');
  assert.ok(p.vel.x > 0 && p.sprinting);
  run(10, 'KeyW', 'ShiftLeft');
  assert.equal(p.yaw, -1);
  assert.equal(p.pitch, .2);
  assert.equal(p.lookBack, null);
});

test('후진 중에도 웅크리기, 정지, 탈진, 벽 충돌과 시점 잠금을 지킨다', () => {
  const { p, level, run } = rig();
  level.colliders.addBox(32, 34, 5, .2);
  run(60, 'KeyS', 'ShiftLeft');
  assert.ok(p.pos.z > 33 && p.pos.z <= 33.581);
  for (const key of ['KeyC', 'KeyW']) {
    run(5, key, 'KeyS', 'ShiftLeft');
    assert.equal(p.sprinting, false);
  }
  p.stamina = .001;
  run(2, 'KeyS', 'ShiftLeft');
  assert.ok(p.exhausted && !p.sprinting);
  run(1, 'KeyQ');
  p.focused = true;
  p.yaw = 1.2;
  run(1, 'KeyQ', 'KeyS', 'ShiftLeft');
  assert.equal(p.yaw, 1.2);
  assert.equal(p.lookBack, null);
  p.reset(32, 32, .7);
  run(1, 'KeyQ');
  p.reset(32, 32, -.6);
  run(1);
  assert.equal(p.yaw, -.6);
});
