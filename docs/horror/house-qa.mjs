import fs from 'node:fs';
import assert from 'node:assert/strict';
import { paths } from './house-path.mjs';
export default async function ({ run, press, shot, boot, out }) {
  const old = {
    unlocked: 3,
    best: { 0: 89, 4: 63, 5: 182 },
    clears: { 0: 2, 3: 2, 4: 1, 5: 3 },
    seen: { 0: true, 4: true, 5: true },
    extra: 'keep',
  };
  await run((o) => {
    localStorage.setItem('noclip.progress', JSON.stringify(o));
    localStorage.setItem('noclip.recovery', '[0,1,2,3]');
    localStorage.setItem('noclip.sens', '1.45');
  }, old);
  await boot();
  await run((paths) => {
    n.startGame(5, 1996);
    window.paths = paths;
    window.drive = (name, count = 1700) => {
      const l = g.level,
        path = paths[name],
        e = g.entity;
      l.metrics ??= { near: 0, i: 0, floors: [], maxJump: 0, reveal: [], hands: [] };
      const a = l.metrics;
      for (let t = 0; t < count && g.mode === 'house'; t++) {
        const [x, z] = path[a.i];
        if (Math.hypot(p.pos.x - x, p.pos.z - z) < 0.32) a.i++;
        const [u, v] = path[a.i];
        p.yaw = Math.atan2(p.pos.x - u, p.pos.z - v);
        p.pitch = p.pos.f === 2 ? 0.233 : p.pos.f === 3 ? -0.33 : -0.04;
        p.keys.add('KeyW');
        p.keys.add('ShiftLeft');
        const old = e.los,
          X = e.pos.x,
          Z = e.pos.z;
        tick();
        a.maxJump = Math.max(a.maxJump, Math.hypot(e.pos.x - X, e.pos.z - Z));
        if (e.dist < 5) a.near++;
        if (!old && e.los) a.reveal.push([l.now, p.pos.x, p.pos.z]);
        if (a.floors.at(-1) !== p.pos.f) a.floors.push(p.pos.f);
        if (e.state === '난간') {
          const hand = l.actor.limbs.find((h) => h.s === e.pivot.sign).hand;
          const q = hand.getWorldPosition(p.pos.clone());
          a.hands.push(Math.hypot(q.x - e.pivot.post.x, q.z - e.pivot.post.z));
        }
      }
      return {
        mode: g.mode,
        finish: l.finish,
        time: g.levelT,
        ...a,
        events: (l.trace || []).filter((t) => t[1] !== '발'),
      };
    };
    tick(27);
  }, paths);
  await shot('living');
  await run(() => tick(478));
  await shot('approach');
  await run(() => tick(94));
  await shot('death');
  await run(() => tick(176));
  assert.equal(await run(() => g.mode), 'dead');
  const saved = () => run(() => JSON.parse(localStorage.getItem('noclip.progress')));
  const died = await saved();
  assert.deepEqual(died, { ...old, houseV1: { clears: 0, seen: true } });
  await press('r');
  assert.equal(await run(() => g.level.seed), 1996);
  await press('f');
  await press('f');
  const pose = async (name, frames, look) => {
    const status = await run(
      ({ frames, look }) => {
        const res = drive('up', frames);
        if (look) {
          const [x, z, h] = look;
          p.camera.rotation.set(
            Math.atan2(h - p.camera.position.y, Math.hypot(x - p.pos.x, z - p.pos.z)),
            Math.atan2(p.pos.x - x, p.pos.z - z),
            0,
            'YXZ',
          );
        }
        return [res.mode, g.level.now, g.entity.state, p.pos.f];
      },
      { frames, look },
    );
    console.log(name, status);
    await shot(name);
  };
  await pose('parallel', 71, [17.45, 36.24, 1.46]);
  await pose('rail', 125, [15.8, 27.28, 1.36]);
  await pose('attack', 14, [15.58, 26.61, 1.55]);
  await pose('steps', 49);
  await pose('upper', 73);
  await pose('landing', 95);
  await pose('porch', 208);
  const a = await run(() => drive('up'));
  console.log('up', a.time, a.finish, a.floors, a.hands.slice(0, 3));
  assert.equal(a.finish, 'safe');
  assert.ok(a.hands.length >= 27 && a.hands.every((d) => Math.abs(d - 0.104) < 0.005));
  await run(() => tick(158));
  await shot('rec');
  await press('Enter');
  await run(() => tick(40));
  await shot('cleared');
  assert.equal(await run(() => g.state.done), true);
  await press('Enter');
  assert.deepEqual(
    await run(() => [g.mode, g.menu.current, g.archive, localStorage.getItem('noclip.sens')]),
    ['title', 'tapes', [0, 1, 2, 3], '1.45'],
  );
  assert.deepEqual(await saved(), { ...old, houseV1: { seen: true, clears: 1, best: Math.round(a.time) } });
  await press('ArrowRight');
  await press('ArrowRight');
  await shot('shelf');
  await press('ArrowRight');
  await press('Enter');
  assert.deepEqual(await run(() => [g.mode, !!g.postscript]), ['ending', true]);
  console.log(
    'archive',
    await run(() => {
      tick(1510);
      return [g.mode, n.recording.stage.figure.visible];
    }),
  );
  const results = [a];
  const fail = await run(() => {
    n.startGame(5, 1996);
    return drive('cut');
  });
  assert.equal(fail.finish, 'dead');
  await press('r');
  assert.equal(await run(() => g.level.seed), 1996);
  const juke = await run(() => drive('feint', 255));
  assert.equal(await run(() => g.entity.pos.f), 2);
  await run(() => {
    p.camera.rotation.set(0.05, Math.atan2(p.pos.x - 14.7, p.pos.z - 24.5), 0, 'YXZ');
  });
  await shot('feint');
  assert.equal((await run(() => drive('feint'))).finish, 'safe');
  console.log('crossing capture & kitchen escape', fail.time, juke.time);
  for (const seed of [1996, 1, 13, 91, 417, 77, 4096, 9001])
    for (const name of ['up', 'feint']) {
      const v = await run(
        ({ seed, name }) => {
          n.startGame(5, seed);
          const result = drive(name);
          return { ...result, seed, name };
        },
        { seed, name },
      );
      console.log(seed, name, v.finish, v.time, v.near);
      results.push(v);
    }
  fs.writeFileSync(out + '/runs.json', JSON.stringify(results, null, 2));
  assert.ok(results.every((d) => d.finish === 'safe' && d.maxJump < 0.22));
  assert.equal((await saved()).houseV1.clears, 18);
}
