import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { Player } from '../../src/player/player.js';
import { Blueprint, pt, along, D, floorAt } from '../../src/house/map.js';
import { Resident } from '../../src/house/hunt.js';
import { paths, follow } from './house-path.mjs';
const m = new Blueprint(1996);
function route(map, name, live = true, limit = 1400, reverse = false, sprint = true) {
  const path = paths[name],
    p = new Player(new PerspectiveCamera()),
    e = new Resident(map);
  const lv = {
    grid: map.grid,
    colliders: {
      resolve: (q, r) => {
        map.resolve(q, r);
        if (live) e.separate(q);
      },
      hits: () => false,
    },
    theme: { wallH: 6 },
    isWaterAt: () => false,
    groundAt: () => floorAt(p.pos),
  };
  p.reset(map.spawn.x, map.spawn.z, -0.613);
  p.pos.f = 0;
  let i = 0,
    grip = 0,
    reach = 0,
    hit = false,
    empty = false;
  let close = 0,
    front = false,
    stair = false;
  for (let t = 0; t < limit && p.pos.x < 34; t++) {
    i = follow(p, path, i, sprint);
    if (reverse) {
      p.yaw += Math.PI;
      p.keys.delete('KeyW');
      p.keys.add('KeyS');
    }
    const s = p.update(1 / 60, t / 60, lv);
    if (live) {
      if (e.update(p.pos, p.crouch, s)) {
        hit = true;
        break;
      }
      if (e.dist < 5) close++;
      if (e.state === '손뻗기') reach++;
      if (e.state === '난간') grip++;
      if (p.pos.x < 8 && e.pos.f === 2 && e.pos.z < 25) empty = true;
      if (e.pos.z < p.pos.z && e.pos.x < 15.95 && p.pos.z < 29 && p.pos.z > 26) front = true;
      if (e.pos.f === 1) stair = true;
    }
  }
  return { hit, win: p.pos.x >= 34, grip, reach, close, front, empty, stair, p, e };
}
test('05 · fixed geometry and two-way stairs across 128 seeds', () => {
  for (let seed = 0; seed < 128; seed++) {
    const map = new Blueprint(seed);
    for (const name of ['up', 'cut', 'down']) {
      const r = route(map, name, false);
      assert.ok(r.win, seed + ' ' + name);
      assert.equal(r.p.pos.f, 0);
    }
    for (const i of [0, 1]) {
      const [a, , b] = map.nav.ends[i];
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        const p = pt(from.x, from.z, from.f);
        for (let j = 0; j < 84; j++) {
          p.z += Math.sign(to.z - p.z) / 12;
          map.resolve(p, 0.32);
        }
        assert.equal(p.f, to.f);
      }
    }
  }
});
test('05 · same sight, turn and false prediction at the first staircase', () => {
  const a = route(m, 'up', true, 257),
    b = route(m, 'feint', true, 257);
  assert.equal(a.grip, 27);
  assert.equal(a.reach, 18);
  assert.ok(a.front);
  assert.ok(b.empty);
  assert.ok(route(m, 'up').stair);
  assert.ok(route(m, 'cut').hit);
  assert.ok(route(m, 'feint').win);
  assert.ok(route(m, 'up', true, 1200, true).win);
});
test('05 · steady walking cannot bait repeated misses, but sprinting still allows escape', () => {
  for (const name of Object.keys(paths)) {
    assert.ok(route(m, name, true, 2100, false, false).hit, name + ' walking');
    if (name !== 'cut') assert.ok(route(m, name).win, name + ' sprinting');
  }
});
test('05 · two blind movements with identical evidence give identical search and patrol', () => {
  const x = new Resident(m),
    y = new Resident(m);
  for (const e of [x, y]) for (let i = 0; i < 32; i++) e.update(pt(11, 42 - i * 0.055), 0, 0);
  for (let i = 0; i < 446; i++) {
    x.update(pt(3.6, 3), 1, 0);
    y.update(pt(25, 3.3), 1, 0);
    assert.ok(!x.los && !y.los);
    assert.deepEqual([x.goal, x.path, x.pos, x.state], [y.goal, y.path, y.pos, y.state]);
  }
  assert.equal(x.state, '순찰');
});
test('05 · direct vision, dual panes, lowered head, furniture and stacked floors', () => {
  const e = new Resident(m);
  assert.ok(e.perceive(m.spawn, 0, 0).glass);
  assert.ok(!e.perceive(pt(13.58, 37.7), 1, 0).seen);
  assert.ok(!m.ray(along(pt(11, 21), 1.5), along(pt(11, 21, 1), 1.5), true));
  assert.ok(m.ray(along(pt(10, 15.25), 1.5), along(pt(10, 15.25, 1), 1.5), true));
  for (const [a, b] of [
    [pt(13.6, 37), pt(15.8, 37)],
    [pt(10.5, 21), pt(10.5, 21, 1)],
    [pt(8.6, 16, 1), pt(9.41, 16, 1)],
    [pt(11.55, 33.6), pt(8.55, 33.6)],
    [pt(13.2, 22), pt(14.3, 22, 2)],
  ]) {
    const enemy = new Resident(m);
    enemy.pos = a;
    enemy.yaw = Math.atan2(b.x - a.x, b.z - a.z);
    for (let i = 0; i < 64; i++) {
      enemy.age = i;
      assert.ok(!enemy.attack(b));
    }
  }
});
test('05 · attack windup, miss, dodge from exhaustion and cooldown', () => {
  for (const dodge of [true, false]) {
    const e = new Resident(m);
    e.pos = pt(12, 39);
    e.yaw = 0;
    const p = new Player(new PerspectiveCamera());
    p.reset(12, 40.3, 0);
    p.pos.f = 0;
    p.exhausted = true;
    p.stamina = 0;
    e.active = true;
    e.go('덮침');
    let hit = 0;
    for (let i = 1; i <= 63; i++) {
      if (dodge && i > 18) p.keys.add('KeyD');
      p.update(1 / 60, i / 60, {
        isWaterAt: () => false,
        groundAt: () => 0,
        theme: { wallH: 6 },
        colliders: m.grids[0],
        grid: m.grid,
      });
      if (e.update(p.pos, 0, 0)) {
        hit = i;
        break;
      }
    }
    if (dodge) {
      assert.equal(hit, 0);
      assert.equal(e.state, '헛손질');
      for (let j = 0; j < 53; j++) e.update(p.pos, 0, 0);
      assert.equal(e.state, '헛손질');
    } else assert.ok(hit >= 48 && hit < 63);
  }
});
