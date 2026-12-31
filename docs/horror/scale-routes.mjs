import fs from 'node:fs';
import assert from 'node:assert/strict';
import { setup } from './scale-pilot.mjs';
export default async function ({ boot, press, run, page, shot, out }) {
  const original = {
    unlocked: 3,
    clears: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 2 },
    seen: { 4: true },
    best: { 3: 97, 4: 142 },
    extra: 'test',
  };
  await run((data) => {
    localStorage.setItem('noclip.progress', JSON.stringify(data));
    localStorage.setItem('noclip.recovery', '[0,1,2,3]');
    localStorage.setItem('noclip.sens', '1.45');
  }, original);
  for (const [i, [seed, mode, id]] of [
    [1996, 'direct', 'D'],
    [18, 'bus', 'E'],
    [991, 'direct', 'E'],
    [4, 'bus', 'D'],
  ].entries()) {
    await boot(seed);
    await press('ArrowDown');
    await press('ArrowDown');
    await press('Enter');
    if (i === 0) await shot('shelf');
    await press('ArrowRight');
    await press('ArrowRight');
    await press('Enter');
    assert.equal(await run(() => g.mode), 'model');
    if (i === 2)
      await run(() => {
        Object.assign(g.settings, { comfort: 1, shake: 0, volume: 0, reduceFlash: 1, quality: 0 });
        n.applySettings();
      });
    await run(setup);
    try {
      await run(() => {
        tap('KeyV');
        begin();
      });
      if (i === 0) {
        await run(() => {
          const o = w.station('B');
          walk(o.x, 82.36);
          pull('B', 'set');
          walk(o.x, 80.77);
          waitFor(() => w.hand.state === 'patrol' && Math.hypot(w.hand.x - o.x, w.hand.z - 78) < 2);
          face(o.x, 76, 1);
          key('KeyW', true);
          waitFor(() => w.hand.state === 'fall');
          key('KeyW', false);
          tap('Escape');
          const count = w.now;
          tick(90);
          if (g.mode !== 'paused' || w.now !== count) throw Error('pause');
          n.resume();
          tick(70);
        });
        await shot('caught');
        await run(() => tick(135));
        await shot('label');
        await run(() => tick(50));
        await shot('dead');
        assert.deepEqual(await run(() => [g.mode, g.progress.clears[5] ?? 0, g.progress.seen[5]]), [
          'dead',
          0,
          true,
        ]);
        await press('r');
        await run(setup);
        assert.deepEqual(await run(() => [g.level.seed, w.now, w.pins.length]), [seed, 0, 0]);
        await run(() => begin());
      }
      await run(
        ({ mode, i }) => {
          if (i === 3) {
            const o = w.station('B');
            walk(o.x, 82.36);
            pull('B', 'set');
            walk(o.x + 0.89, 80.77);
            walk(o.x + 0.89, 77);
            tick(78);
            walk(o.x + 0.89, 80.74);
            walk(o.x, 82.36);
            tick(130);
            if (w.done.B) throw Error('unintended');
          }
          station('B', mode);
          walk(42, 72);
          walk(42, 66.4);
          tension();
        },
        { mode, i },
      );
      await run(
        ({ mode, id, i }) => {
          if (i === 3) {
            walk(w.station('E').x, 65.4);
            pull('E', 'set');
          }
          station(id, mode);
          fork(id);
          waitFor(() => w.peel > 0.2);
          tap('Escape');
          tick(33);
          n.resume();
          if (i === 3) tick(385);
          after();
        },
        { mode, id, i },
      );
      await run(
        ({ mode, i }) => {
          if (i === 3) {
            walk(46, 20.36);
            pull('R', 'set');
            walk(43.39, 20.36);
            pull('R', 'pull');
            tick(449);
            if (w.armed || w.done.G) throw Error('spring');
            walk(46, 20.36);
          }
          station(mode === 'bus' ? 'R' : 'L', mode);
          ending();
          tap('Escape');
          tick(30);
          n.resume();
          tick(301);
        },
        { mode, i },
      );
      const data = await run(() => ({
        log,
        trace: g.level.trace.filter((e) => e[1] !== 'tick'),
        t: g.levelT,
        p: g.progress,
        guard,
        mode: g.mode,
        done: g.state.done,
      }));
      console.log(seed, mode, id, data.t, data.guard, data.mode, data.done);
      assert.ok(data.done);
      assert.equal(data.p.clears[5], i + 1);
      assert.equal(data.p.unlocked, 3);
      assert.equal(data.p.extra, 'test');
      assert.deepEqual(data.guard, { lock: 0, mouse: 0 });
      fs.writeFileSync(out + '/run-' + seed + '.json', JSON.stringify(data));
      await press('Enter');
      assert.deepEqual(
        await run(() => [g.mode, g.menu.current, g.archive, localStorage.getItem('noclip.sens')]),
        ['title', 'tapes', [0, 1, 2, 3], '1.45'],
      );
    } catch (e) {
      await shot('failure');
      console.log(await run(() => [g.mode, log.slice(-12), g.level.trace?.slice(-5), w.goal, w.mass]));
      throw e;
    }
  }
  await press('ArrowRight');
  await press('ArrowRight');
  await press('ArrowRight');
  await press('Enter');
  assert.deepEqual(await run(() => [g.mode, !!g.postscript]), ['ending', true]);
  console.log(
    'Archive playback',
    await run(() => {
      tick(1510);
      return [g.mode, n.recording.stage.figure.visible, g.progress];
    }),
  );
}
