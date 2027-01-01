import assert from 'node:assert/strict';
export default async function ({ press, run, shot }) {
  const data = await run(() => {
    Object.assign(g.settings, { quality: 0, volume: 0, captions: 1, comfort: 1, reduceFlash: 1 });
    n.applySettings();
    n.startGame(5, 1996);
    tick(1);
    const start = p.pos.z;
    key('KeyV', true);
    key('KeyV', false);
    p.yaw = 0;
    key('KeyW', true);
    key('ShiftLeft', true);
    key('KeyQ', true);
    tick(22);
    const rear = [p.yaw, p.pos.z, document.getElementById('cue').textContent];
    key('KeyQ', false);
    tick(21);
    key('KeyW', false);
    key('ShiftLeft', false);
    const front = [p.yaw, p.pos.z, document.getElementById('cue').textContent];
    p.yaw = Math.PI;
    key('KeyS', true);
    key('ShiftLeft', true);
    tick(15);
    const back = p.pos.z;
    key('KeyS', false);
    key('ShiftLeft', false);
    return { start, rear, front, back };
  });
  console.log('reverse/quiet', data);
  assert.ok(Math.abs(data.rear[0] - Math.PI) < 0.01 && Math.abs(data.front[0]) < 0.01);
  assert.ok(data.back < data.front[1] && data.front[1] < data.rear[1] && data.rear[1] < data.start);
  assert.notEqual(data.rear[2], data.front[2]);
  await shot('quiet');
  await press('Escape');
  const freeze = await run(() => {
    const l = g.level,
      before = l.now;
    tick(90);
    const frozen = l.now,
      mode = g.mode;
    n.resume();
    g.update(1.6);
    const gap = l.now - frozen;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    tick(200);
    delete document.hidden;
    const result = [mode, before, frozen, gap, g.mode, l.now];
    n.resume();
    tick(3);
    return [...result, g.mode, l.now];
  });
  console.log('pause/stall/hidden', freeze);
  assert.deepEqual(freeze, ['paused', 59, 59, 6, 'paused', 65, 'house', 68]);
  const events = await run(() => {
    n.startGame(5, 1996);
    tick(502);
    const q = g.camera.quaternion.clone();
    tick(96);
    return [
      g.mode,
      q.angleTo(g.camera.quaternion),
      g.level.trace.filter((e) => ['덮침', '포획'].includes(e[1])),
    ];
  });
  console.log('comfort', events);
  assert.equal(events[0], 'houseEnd');
  assert.ok(events[1] < 0.0001);
  await press('r');
  assert.equal(await run(() => g.mode), 'house');
  const test = await run(() => {
    // Isolated boundary fixture. No warp or sensing shortcuts in the route pilots.
    const l = g.level;
    p.pos.set(33.998, 0, 5.6);
    p.pos.f = 0;
    p.yaw = -Math.PI / 2;
    Object.assign(g.entity, {
      active: true,
      state: '덮침',
      age: 49,
      yaw: Math.PI / 2,
      pos: { x: 33.37, z: 5.6, f: 0 },
    });
    p.keys.add('KeyW');
    p.keys.add('ShiftLeft');
    tick(1);
    return [l.finish, g.entity.age, g.progress.houseV1.clears];
  });
  assert.deepEqual(test, ['safe', 49, 1]);
  await press('Space');
  assert.ok(await run(() => g.state.done));
  await press('r');
  assert.equal(await run(() => g.level.seed), 1996);
  console.log('threshold priority and R passed');
}
