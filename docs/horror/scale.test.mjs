import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Works, config, dist } from '../../src/scale/works.js';
import { Scale } from '../../src/scale/session.js';
import { Player } from '../../src/player/player.js';
import { setup } from './scale-pilot.mjs';
const near = (x = 40, z = 78) => ({ x, z });
function rig() {
  const w = new Works(1996);
  w.done.A = w.started = true;
  w.hand.zone = near();
  Object.assign(w.hand, near());
  w.bus.depth = 1;
  return w;
}
const step = (w, n, p = near(), speed = 1) => {
  while (n--) w.step(p, speed);
};
test('12 / 42 / 75 and last world position, cover and stillness', () => {
  const w = rig(),
    h = w.hand;
  step(w, 11);
  assert.equal(h.state, 'patrol');
  step(w, 1);
  assert.equal(h.state, 'aim');
  step(w, 41);
  assert.equal(h.state, 'aim');
  step(w, 1);
  assert.equal(h.state, 'fall');
  const pos = { ...h.lock };
  step(w, 74, near(44));
  assert.equal(h.state, 'fall');
  step(w, 1, near(44));
  assert.equal(h.result, 'miss');
  assert.deepEqual(pos, h.lock);
  for (const cover of [true, false]) {
    const a = rig();
    step(a, 53);
    step(a, 1, cover ? near(42, 81) : near(), 0);
    if (!cover) {
      assert.equal(a.hand.state, 'aim');
      step(a, 5, near(), 0);
    }
    assert.equal(a.hand.state, 'search');
  }
  const a = rig();
  step(a, 300, near(42, 82));
  assert.equal(a.hand.id, 0);
  step(a, 300, near(65, 16));
  assert.equal(a.hand.id, 0);
});
test('짧은 방향 전환은 노출을 보류하고 실제 정지나 엄폐는 지운다', () => {
  for (const action of ['turn', 'stop', 'cover']) {
    const a = rig();
    step(a, 8);
    step(a, action === 'stop' ? config.stop : 1, action === 'cover' ? near(42, 81) : near(), 0);
    step(a, 4);
    assert.equal(a.hand.state, action === 'turn' ? 'aim' : 'patrol');
  }
});
test('bus wins ties, roof entered after lock, moving socket', () => {
  const w = rig();
  Object.assign(w.bus, near(), { speed: 0.3, dir: 1, base: near(), depth: 0 });
  step(w, 54);
  assert.equal(w.hand.target, 'bus');
  const q = w.hand.lock;
  w.roofs.push({ ...q, w: 2, d: 2, h: 3 });
  step(w, 75);
  assert.equal(w.hand.result, 'block');
  assert.ok(!w.finish);
  for (const [dx, stroke, result] of [
    [0.31, 1, 'fix'],
    [0.33, 1, 'miss'],
    [0, 0.93, 'late'],
    [0, 0.94, 'fix'],
  ]) {
    const a = rig();
    a.select = 'B';
    a.armed = true;
    a.stroke = stroke;
    Object.assign(a.hand, { y: 0, lock: near(a.socket.x + dx) });
    assert.equal(a.strike(near(43)), result);
  }
});
test('actual movement after a 300 ms response avoids the descending pin', () => {
  for (const reverse of [false, true]) {
    const w = rig(),
      p = new Player(new T.PerspectiveCamera());
    const level = {
      grid: w.grid,
      colliders: w.colliders,
      groundAt: () => 0,
      isWaterAt: () => false,
      theme: { wallH: 28 },
    };
    p.reset(40, 78, 0);
    step(w, 54);
    step(w, 18, near(), 0);
    p.vel.y = reverse ? 2.6 : 0;
    p.keys.add('KeyW');
    for (let j = 18; j < 75; j++) {
      p.update(1 / 60, j / 60, level);
      w.step(p.pos, 2.6);
    }
    assert.equal(w.hand.result, 'miss');
    assert.ok(dist(p.pos, w.hand.lock) > config.hit);
  }
});
test('128 seeds × both exits × walking and spring bus, through the live Player collider', () => {
  const p = new Player(new T.PerspectiveCamera(72, 16 / 9, 0.05, 200));
  for (let seed = 1; seed <= 128; seed++)
    for (const route of ['D', 'E'])
      for (const mode of ['bus', 'direct']) {
        const trace = [];
        const w = new Works(seed, (e, q) => {
          if (e !== 'tick') trace.push([w.now, e, q.x, q.z]);
        });
        const l = Object.assign(Object.create(Scale.prototype), {
          w,
          trace,
          grid: w.grid,
          theme: { wallH: 26 },
        });
        const g = (l.game = { player: p, level: l, mode: 'model' });
        p.reset(42, 98.35, 0);
        Object.assign(globalThis, {
          window: globalThis,
          p,
          g,
          tick: (count = 1) => {
            for (let i = 0; i < count && !w.finish; i++) {
              const x = p.pos.x,
                z = p.pos.z;
              p.update(1 / 60, w.now / 60, l);
              w.step(p.pos, Math.hypot(p.pos.x - x, p.pos.z - z) * 60);
              if (w.finish) g.mode = 'scaleEnd';
            }
          },
          key: (code, down) => {
            if (down) {
              p.keys.add(code);
              if (code === 'KeyE') w.use(l.nearest());
            } else p.keys.delete(code);
          },
          aim: (x, z, y = 1.62) =>
            p.look(
              p.yaw - Math.atan2(p.pos.x - x, p.pos.z - z),
              p.pitch - Math.atan2(y - 1.62, Math.hypot(p.pos.x - x, p.pos.z - z)),
              1,
            ),
        });
        setup();
        try {
          begin();
          station('B', mode);
          walk(42, 72);
          walk(42, 66.4);
          tension();
          station(route, mode);
          fork(route);
          after();
          station(mode === 'bus' ? 'R' : 'L', mode);
          ending();
          assert.equal(w.finish, 'escape');
          assert.equal(w.pins.length, 4);
          assert.equal(w.done[route], true);
        } catch (e) {
          throw Error([seed, route, mode, e.message].join(' '));
        }
      }
});
