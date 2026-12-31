// node --test docs/horror/doll.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Grid, DOOR, WALL } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { Level } from '../../src/world/level.js';
import { classrooms } from '../../src/data/levels/classrooms.js';
import { Doll } from '../../src/entities/doll.js';
import { DollPursuit } from '../../src/entities/dollPursuit.js';
import { dollWaypoint } from '../../src/entities/dollRoute.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { clear } from '../../src/horror/creatures/navigation.js';

function classroom() {
  const grid = new Grid({ W: 5, H: 5, cell: 4, doorW: 1.3 });
  const colliders = new ColliderGrid(grid);
  grid.edges.fill(0, 0, -1);
  grid.setEdge(12, 1, DOOR);
  grid.setEdge(17, 1, WALL);
  colliders.add(7.9, 8, 8.1, 9.35);
  colliders.add(7.9, 10.65, 8.1, 16);
  return Object.assign(Object.create(Level.prototype), {
    grid, colliders, W: grid.W, H: grid.H, S: grid.S, theme: classrooms,
    layout: { entityCell: 10, exitFace: 0 }, items: [],
    lamps: Array.from({ length: grid.size }, () => ({ b: 0 })),
  });
}

test('책상 사이의 실제 모서리만 잇고, 직선이 열리면 경로를 버린다', () => {
  const level = classroom(), memory = new DollPursuit();
  level.colliders.addBox(6, 4, 1.4, 1.5, true);
  level.colliders.addBox(9, 4, 1.4, 1.5, true);
  let p = { x: 3, z: 4 };
  const goal = { x: 12, z: 4 };
  assert.ok(!clear(level, p, goal));
  for (let i = 0; i < 6 && p !== goal; i++) {
    const next = dollWaypoint(memory, level, p, goal, .05);
    assert.ok(clear(level, p, next));
    if (i === 0) assert.ok(Math.abs(next.z - 4) > 1);
    p = next;
  }
  assert.equal(p, goal);
  assert.equal(memory.route, null);
});

test('연속 목격만 추정하고 멈춤, 방향 반전, 장애물을 존중한다', () => {
  const level = classroom(), m = new DollPursuit();
  const from = { x: 3, z: 10 }, last = { x: 10, z: 10 };
  for (let i = 0; i <= 5; i++) m.see(.05, { x: 10, z: 9.25 + i * .15 }, false);
  assert.ok(m.lead(level, from, last).z > last.z);
  m.see(.05, { x: 10, z: 9.85 }, false);
  assert.equal(m.lead(level, from, last), last);
  for (let i = 0; i <= 5; i++) m.see(.05, { x: 10, z: 9.25 + i * .15 }, false);
  level.colliders.addBox(10, 11.5, 2, .3, true);
  const goal = m.lost(.05, level, last, last, .05);
  assert.ok(goal.z > last.z && goal.z < 11.1);
  m.see(.05, last, false);
  m.see(.05, last, false);
  assert.equal(m.lost(.05, level, from, last, .05), last);
});

test('시야를 놓친 뒤 들을 수 있는 발걸음 한 번만 경로를 정정한다', () => {
  const level = classroom(), m = new DollPursuit();
  const from = { x: 3, z: 10 }, last = { x: 10, z: 10 }, step = { x: 10, z: 12 };
  assert.equal(m.hear(level, from, last, step, 3, .5), false);
  assert.equal(m.hear(level, from, last, step, 9, .5), false);
  assert.equal(m.hear(level, from, last, step, 22, 4), false);
  assert.equal(m.hear(level, from, last, step, 22, .5), true);
  assert.equal(m.hear(level, from, last, step, 22, .6), false);
  assert.equal(m.lost(.05, level, from, last, .55), last);
  const beyond = m.lost(.05, level, last, last, .6);
  assert.ok(beyond.z >= step.z && beyond.z <= step.z + level.S);
  assert.equal(m.lost(.05, level, from, last, .65), beyond);
  m.see(.05, last, false);
  assert.equal(m.clue, null);
});

test('출구, 열쇠, 막다른 길, 오래된 목격에는 매복하지 않는다', () => {
  function twice(configure, gap = .4) {
    const level = classroom(), m = new DollPursuit();
    const from = { x: 3, z: 10 }, last = { x: 10, z: 10.6 };
    configure(level);
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 6; j++) m.see(.05, last, true);
      for (let t = .05; t <= (i ? .4 : gap); t += .05) m.lost(.05, level, from, last, t);
      if (!i) assert.equal(m.cover, null);
    }
    return m.cover;
  }
  assert.ok(twice(() => {}));
  assert.equal(twice(l => { l.layout.exitFace = 11 * 4; }), null);
  assert.equal(twice(l => l.items.push({ x: 6.75, z: 10, type: 'key' })), null);
  assert.equal(twice(l => [0, 2, 3].forEach(d => l.grid.setEdge(12, d, WALL))), null);
  assert.equal(twice(() => {}, 10), null);
});

test('같은 문에서 두 번 사라지면 옆에 멈추고 재발견 시 유예한다. 조명 아래 정지와 초기화도 유지한다', () => {
  const tex = new Proxy({}, { get: (o, k) => (o[k] ??= new THREE.Texture()) });
  const doll = new Doll(new MaterialLibrary({ get: k => tex[k] }));
  const level = classroom(), camera = new THREE.PerspectiveCamera(72, 16 / 9, .05, 80);
  const player = { pos: new THREE.Vector3(), flashOn: true, flashlight: { intensity: 30 } };
  for (const hz of [20, 30, 60]) {
    doll.reset(level);
    assert.equal(doll.pursuit.cover, null);
    assert.equal(doll.pursuit.peek, null);
    assert.equal(doll.pursuit.waited, false);
    doll.active = true;
    doll.pos.set(3, 0, 10);
    let held = 0, revealed = false, stopped = 0;
    for (let frame = 0; frame < 7 * hz; frame++) {
      const time = frame / hz;
      const peek = (start, end) => Math.max(0, Math.min(1.85, (time - start) * 2.6, (end - time) * 2.6));
      const side = peek(.45, 1.7) + peek(2.25, 5.15);
      player.pos.set(Math.max(8.3, 10 - Math.max(0, time - 5.15) * 2.6), 0, 10 + side);
      camera.position.set(player.pos.x, 1.55, player.pos.z);
      camera.lookAt(doll.pos.x, 1.38, doll.pos.z);
      const pos = doll.pos.clone();
      const ev = doll.update(1 / hz, { player, level, camera, time, glitch: 0 });
      assert.ok(!ev.includes('caught'));
      assert.ok(!level.hitsCollider(doll.pos.x, doll.pos.z, .244));
      if (doll.observed) {
        assert.ok(pos.equals(doll.pos));
        stopped++;
      }
      if (time < 2.25) assert.equal(doll.pursuit.cover, null);
      if (doll.pursuit.cover && doll.travel === 0) held++;
      if (held && doll.los && !revealed) {
        assert.ok(doll.reaction >= .49);
        revealed = true;
      }
    }
    assert.ok(held >= hz && stopped > hz && revealed, String(hz));
  }
});
