import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Texture } from 'three';
import { Level } from '../../src/world/level.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { Hound } from '../../src/entities/hound.js';
import { Doll } from '../../src/entities/doll.js';
import { Backflow } from '../../src/entities/backflow.js';
import { Molt } from '../../src/entities/smiler.js';
import { Player } from '../../src/player/player.js';

const textures = {};
const materials = new MaterialLibrary({ get: k => textures[k] ??= new Texture() });
const camera = new PerspectiveCamera(72, 16/9, .05, 90);
const player = new Player(camera);

test('00·01·03 첫 등장은 시야 밖에서, 이후에는 실제 보폭으로만 합류한다', () => {
  for (const [id, Actor] of [[0,Hound], [1,Doll], [3,Molt]]) {
    const level = new Level(LEVELS[id], 1996, materials);
    const e = new Actor(materials);
    e.reset(level);
    const g = level.grid;
    const path = g.findPath(level.layout.spawn, level.layout.exitFace >> 2, null, []);
    const cell = path.at(-4);
    player.reset(g.centerX(cell), g.centerZ(cell), 0);
    const world = { level, player, camera, time: 0, have: 0 };
    e.grace = 0;
    assert.ok(e.update(.05, world).includes('awake'));
    assert.ok(e.dist >= 12 && !e.los && !e.chasing);
    assert.ok(!level.hitsCollider(e.pos.x, e.pos.z, .43));
    if (id === 3) assert.ok(!level.isLit(...level.cellAt(e.pos.x, e.pos.z)));
    const prev = e.pos.clone();
    for (let i = 0; i < 120; i++) {
      world.time += .05;
      if (i % 9 === 0) e.hear(player.pos.x, player.pos.z, 7.14, level, 'step');
      e.update(.05, world);
      assert.ok(prev.distanceTo(e.pos) <= .221);
      prev.copy(e.pos);
    }
    level.dispose();
  }
});

test('00 웅크린 걸음과 한 걸음은 무시하고, 이어지는 보행만 순찰을 바꾼다', () => {
  const level = new Level(LEVELS[0], 3, materials);
  const e = new Hound(materials);
  e.reset(level);
  e.active = true;
  const { x, z } = level.center(...level.spawnCell);
  const step = (offset, radius) => e.hear(x + offset, z, radius, level, 'step');
  for (let i = 0; i < 4; i++) assert.equal(step(0, 2.04), false);
  assert.equal(step(0, 7.14), false);
  assert.equal(e.path.length, 0);
  e.encounter.tick(e, .45);
  assert.equal(step(1.15, 7.14), false);
  assert.ok(e.path.length > 0 && e.path.length <= 5 && e.path === e.encounter.route);
  assert.equal(e.state, 'wander');
  assert.ok(e.hear(e.pos.x, e.pos.z, 17, level, 'step'));
  assert.ok(e.chasing && !e.path.length);
  level.dispose();
});

test('02 입수 없이도 두 번째와 마지막 수조를 선점하고, 상륙 후에는 질주로 탈출한다', () => {
  const level = new Level(LEVELS[2], 1996, materials);
  const { grid: g, layout } = level;
  const e = new Backflow(materials);
  function run(sprint) {
    e.reset(level);
    player.reset(g.centerX(layout.spawn), g.centerZ(layout.spawn), 0);
    player.keys.add('KeyW');
    const path = g.findPath(layout.spawn, layout.exitFace >> 2, i => !layout.water[i], []);
    const gates = new Set();
    let climbed = false;
    for (let frame = 1; frame <= 1000; frame++) {
      const time = frame * .05;
      const next = path.at(-1);
      const point = next == null ? level.exit : level.center(...level.xy(next));
      const { x, z } = level.wrapDelta(point.x - player.pos.x, point.z - player.pos.z);
      if (Math.hypot(x,z) < (next == null ? .5 : .18)) {
        if (next == null) return climbed && 'escaped';
        path.pop();
        continue;
      }
      player.yaw = Math.atan2(-x, -z);
      if (sprint && e.chasing) player.keys.add('ShiftLeft');
      player.update(.05, time, level);
      assert.ok(!player.inWater);
      const events = e.update(.05, { player, camera, time });
      if (events.includes('climb')) {
        assert.ok(layout.crossings.every(cell => gates.has(cell)));
        climbed = true;
      }
      if (!e.chasing) gates.add(g.cellAt(e.pos.x,e.pos.z));
      if (events.includes('caught')) return climbed && 'caught';
    }
    assert.fail('시간 내에 탈출 또는 포획 실패');
  }
  assert.equal(run(false), 'caught');
  assert.equal(run(true), 'escaped');
  level.dispose();
});
