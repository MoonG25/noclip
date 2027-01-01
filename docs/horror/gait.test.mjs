import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Texture, Vector3 } from 'three';
import { Gait } from '../../src/audio/gait.js';
import { Hound } from '../../src/entities/hound.js';
import { Doll } from '../../src/entities/doll.js';
import { Backflow } from '../../src/entities/backflow.js';
import { Molt } from '../../src/entities/smiler.js';
import { swimPose } from '../../src/entities/bodies/backflow.js';
import { Grid, OPEN } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { Level } from '../../src/world/level.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { MaterialLibrary } from '../../src/render/materials.js';

const textures = {}, materials = new MaterialLibrary({ get: k => textures[k] ??= new Texture() });
const actors = [Hound, Doll, Backflow, Molt].map(Type => new Type(materials));
const camera = new PerspectiveCamera();
camera.position.set(10, 1.6, 24);
const seed = 731;
function setup(index) {
  const e = actors[index];
  const grid = new Grid({ W: 8, H: 8, cell: 4, doorW: 1.3, wrap: index === 2 });
  grid.edges.fill(OPEN, 0, -1);
  const level = Object.assign(new Level(LEVELS[index], seed), {
    grid, W: grid.W, H: grid.H, S: grid.S, colliders: new ColliderGrid(grid), items: [],
    layout: { entityCell: 18, spawn: 45, exitFace: 0, water: new Uint8Array(grid.size).fill(+(index === 2)) },
  });
  e.reset(level);
  e.active = true;
  e.events.length = 0;
  e.tiltT = e.blinkT = 99;
  const events = [];
  const gait = new Gait(hit => events.push(hit));
  return { e, events, gait };
}

function support(e) {
  const heights = e.shoes.map(shoe => {
    shoe.updateWorldMatrix(true, false);
    const m = shoe.matrixWorld.elements;
    return m[13] - Math.hypot(m[1], m[5], m[9]);
  });
  return heights[0] <= heights[1] ? -1 : 1;
}

for (const hz of [30, 60, 120]) {
  const dt = 1 / hz;
  for (const [index, speed, part, frequency] of [
    [0, 1.2, 'palm', 4.4], [0, 5.2, 'palm', 3.48],
    [1, 1.6, 'sole'], [1, 4.2, 'sole'],
    [3, 1.5, 'toe', 3.85], [3, 4.6, 'heavy', 3.85],
    [2, 3.78, 'tile', 4.9], [2, 8.8, 'swim', 2.3],
  ]) {
    test(hz + ' Hz · ' + part + ' · ' + speed + ' m/s', t => {
      const { e, events, gait } = setup(index);
      const water = index === 2;
      const run = speed > 3;
      if (run) e.state = 'chase';
      e.speed = speed;
      if (part === 'heavy') e.peel = 1;
      if (part === 'tile') {
        e.landed = true;
        e.swim = false;
        e.height = 0;
        e.ashore = 1;
        e.level.layout.water.fill(0);
      }
      let prev = -1;
      const times = [];
      for (let i = 1; i <= hz * 2; i++) {
        e.events.length = 0;
        e.travel = 0;
        if (water) {
          e._advance(dt, { x: e.pos.x, z: e.pos.z + 2 }, speed);
          e.mesh.position.copy(e.pos);
          swimPose(e, camera, i / hz, e.swim ? .36 : 1);
        } else {
          e._move(dt, e.level, { x: 10, z: 28 }, speed);
          if (index === 0) e._animate(dt, i / hz, true);
          else e._animate(dt, i / hz, camera, true, false);
        }
        const count = events.length;
        gait.update(e, dt);
        const hits = events.slice(count);
        if (part === 'sole') {
          const now = support(e);
          assert.equal(hits.length, +(prev !== now), 'only displayed support changes');
          if (hits.length) assert.equal(hits[0].side, now);
          prev = now;
        }
        if (hits.length) {
          assert.equal(hits.length, index === 0 ? 2 : 1);
          const [hit, rear] = hits;
          assert.equal(hit.part, part);
          assert.equal(hit.run, run);
          assert.equal(hit.y, part === 'swim' ? -.35 : 0);
          assert.ok(Math.hypot(hit.x - e.mesh.position.x, hit.z - e.mesh.position.z) < 1.5);
          if (rear) {
            assert.equal(rear.part, 'hind');
            assert.equal(rear.side, -hit.side);
            assert.ok(rear.z < hit.z);
          }
          if (index === 3) {
            const point = e.knees[hit.side > 0 ? 1 : 0].localToWorld(new Vector3(0, -.5, 0));
            assert.ok(Math.abs(point.y) < 1e-6);
          }
          times.push(hit.time);
        }
      }
      assert.ok(times.length >= 3);
      if (frequency) {
        const start = water ? 1 : .5;
        const duration = Math.PI / (speed * frequency);
        assert.equal(times.length, Math.floor(2 / duration + 1 - start));
        const late = times.map((time, i) => time - (start + i) * duration);
        assert.ok(late.every(v => v >= -1e-8 && v <= dt + 1e-8));
        t.diagnostic('max frame quantization ' + (Math.max(...late) * 1000).toFixed(2) + ' ms');
      }
      t.diagnostic(times.length + ' contacts, first ' + times[0].toFixed(4) + ' s');
      const before = events.length;
      for (let i = 0; i < hz; i++) {
        e.travel = 0;
        gait.update(e, dt);
      }
      e.walk += Math.PI;
      e.travel = .15;
      e.events.push('caught');
      gait.update(e, dt);
      gait.update(e, dt, true);
      assert.equal(events.length, before);
    });
  }

  test(hz + ' Hz · existing landing signals, nearest wrapped wrists', t => {
    const { e, events, gait } = setup(2);
    e.climbT = 1.12;
    e.bank = { x: 31.7, z: 10, dx: 1, dz: 0 };
    e.yaw = Math.PI / 2;
    for (let i = 1; e.climbT > 0; i++) {
      e.events.length = 0;
      e._climb(dt);
      e.mesh.position.set(e.level.grid.deltaX(e.pos.x), 0, e.pos.z);
      e.mesh.rotation.y = e.yaw;
      swimPose(e, camera, i * dt, e.ashore);
      gait.update(e, dt);
    }
    assert.deepEqual(events.map(h => [h.side, h.part, h.landing]), [[-1,'tile',true],[1,'tile',true]]);
    for (const [index, event] of events.entries()) {
      assert.ok(Math.abs(event.x) < 1);
      assert.ok(Math.abs(event.time - [.26, .45][index]) <= dt + 1e-8);
    }
    t.diagnostic(events.map(h => h.time.toFixed(4)).join(' / ') + ' s');
  });
}

test('observation and listening stop new sounds even if a phase boundary is crossed', () => {
  for (const index of [0, 1]) {
    const { e, gait, events } = setup(index);
    if (index) e.observed = true;
    else e.listenT = 1;
    for (let i = 0; i < 12; i++) {
      e.walk += .4;
      e.travel = .1;
      gait.update(e, 1/30);
    }
    assert.equal(events.length, 0);
  }
});
