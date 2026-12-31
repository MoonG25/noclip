// Keyboard-only regression routes adapted from walk.mjs and air-runs.mjs.
import assert from 'node:assert/strict';
import { setup, pilot } from './air-pilot.mjs';
export default async function ({ run, press, shot, out }) {
  function walk([index, mode, seed]) {
    const n = window.__noclip;
    n.startGame(index, seed);
    const { game: g, player: p, level: lv, recording: d } = n;
    n.audio.setVolume(0);
    p.flashOn = mode === 'light';
    if (mode === 'crouch') p.keys.add('KeyC');
    if (mode === 'run') p.keys.add('ShiftLeft');
    const goals = [];
    let first;
    const tick = () => {
      if (mode === 'save') {
        if (n.entity.chasing || p.inWater) p.keys.add('ShiftLeft');
        else p.keys.delete('ShiftLeft');
      }
      g.time += 0.05;
      n.update(0.05);
      if (!first && d.current?.began) first = [d.current.spec.id, Math.round(g.levelT)];
    };
    function approach(o, threshold, lookDown) {
      for (let j = 0; j < 160 && g.mode === 'playing'; j++) {
        if (p.focused) {
          tick();
          continue;
        }
        const { x, z } = lv.wrapDelta(o.x - p.pos.x, o.z - p.pos.z);
        const distance = Math.hypot(x, z);
        if (distance <= threshold || (lookDown && g.target === o)) return true;
        p.yaw = Math.atan2(-x, -z);
        p.pitch = lookDown ? Math.atan2(o.y - p.groundY - 1.62, distance) : -0.04;
        p.keys.add('KeyW');
        tick();
        p.keys.delete('KeyW');
      }
      return false;
    }
    for (let j = 0; j <= lv.goalTotal; j++) {
      const targets = lv.exit.unlocked
        ? [lv.exit]
        : lv.items.filter((o) => !o.taken && o.type === lv.theme.goal.item);
      const [target] = targets
        .map((o) => ({
          o,
          path: lv.findPath(...lv.cellAt(p.pos.x, p.pos.z), ...lv.cellAt(o.x, o.z)),
        }))
        .sort((a, b) => a.path.length - b.path.length);
      if (!target.path.every((cell) => approach(lv.center(...cell), 0.18, false))) break;
      approach(target.o, lv.wrap ? 0.5 : 0.75, target.o !== lv.exit);
      if (g.mode === 'playing') tick();
      if (g.mode === 'playing') n.interact();
      if (g.mode !== 'playing' || !target.o.taken) break;
      goals.push(Math.round(g.levelT));
      p.pitch = 0;
    }
    return { index, mode, first, goals, time: Math.round(g.levelT), state: g.mode, detections: d.detections };
  }

  await press('ArrowDown');
  for (let i = 0; i < 4; i++) {
    let win = false;
    // The layout seed does not fix patrol choices. Retry captures on real maps,
    // but surface navigation failures instead of counting them as deaths.
    const seeds = [[1996, 314, 4], [63, 7, 15, 35, 197], [1996, 314, 51], [15, 7, 4, 1996]];
    for (const seed of seeds[i]) {
      for (const mode of i === 0
        ? ['walk', 'crouch']
        : i === 1
          ? ['light', 'walk', 'run']
          : i === 2
            ? ['save', 'walk']
            : ['walk', 'run', 'crouch']) {
        const a = await run(walk, [i, mode, seed]);
        console.log(i, seed, mode, a.goals.length, a.time, a.state);
        if (a.state === 'transition') {
          const after = await run(() => {
            tick(204);
            return [g.mode, g.levelIndex, g.progress.clears, document.getElementById('end-text').textContent];
          });
          assert.deepEqual(after.slice(0, 2), i === 3 ? ['ending', 3] : ['playing', i + 1]);
          assert.equal(after[2][i], 1);
          if (i === 3) {
            assert.match(after[3], /복구한 채널 0\/4/);
            await shot('story-ending');
          }
          console.log('after', after);
          win = true;
          break;
        }
        assert.equal(a.state, 'caught', 'pilot did not reach the exit or get caught');
      }
      if (win) break;
    }
    assert.ok(win, 'stage ' + i);
  }
  await run(setup);
  await run(pilot);
  const voice = await run(async () => {
    const n = __noclip,
      g = n.game;
    start(7);
    const a = n.level.audio;
    const m = g.audio.mixer;
    m.setVolume(0.8);
    await m.ctx.resume();
    await a.voiceReady;
    door();
    go(12, 43);
    send();
    go(12, 34.51);
    look(12, 39);
    for (let i = 0; i < 840 && g.mode === 'air'; i++) step();
    if (g.mode !== 'cut' || !a.voice) throw Error('capture or WAV');
    step(0.3);
    if (a.spoken) throw Error('early line');
    step();
    const meters = [a.headset, m.compressor].map((node) => {
      const meter = m.ctx.createAnalyser();
      node.connect(meter);
      return meter;
    });
    const peaks = [0, 0],
      data = new Float32Array(2048);
    for (let i = 0; i < 47; i++) {
      await new Promise((r) => setTimeout(r, 16));
      meters.forEach((meter, j) => {
        meter.getFloatTimeDomainData(data);
        peaks[j] = Math.max(peaks[j], ...data.map(Math.abs));
      });
      step();
    }
    const original = a.spoken;
    const out = {
      duration: a.voice.duration,
      rate: original.playbackRate.value,
      context: m.ctx.state,
      peaks,
    };
    step(2);
    if (a.spoken !== original || g.mode !== 'dead') throw Error('repeat');
    key('KeyR');
    step(0.2);
    if (
      !a.disposed ||
      n.level.audio === a ||
      n.level.desk.count ||
      document.querySelectorAll('#air-desk').length !== 1
    )
      throw Error('retry');
    return out;
  });
  console.log('headset + master', voice);
  assert.ok(voice.peaks.every((v) => v > 0.001));
  for (const [seed, learn, lane, speed, miss] of [
    [4, 0, 0, 1, 0],
    [35, 0, 0, 1.25, 1],
    [1996, 0, 1, 1.12, 0],
    [73, 0, 0, 0.92, 0],
    [4, 1, 0, 1, 1],
    [35, 1, 1, 1.1, 0],
    [1996, 1, 0, 1.24, 1],
    [73, 1, 0, 1.06, 0],
  ]) {
    const out = await run(
      ([seed, learn, lane, speed, miss]) => {
        const n = __noclip,
          g = n.game;
        start(seed);
        g.audio.mixer.setVolume(0);
        door();
        const l = n.level.link,
          d = n.level.desk;
        const split = () => Math.round(g.levelT * 10) / 10;
        const times = [split()];
        panel();
        patch((learn ? 1.12 : 0.38) * speed);
        times.push(split());
        talk(learn);
        times.push(split());
        if (lane) {
          go(9, 45);
          send();
        }
        enterLane(lane);
        for (let i = 0; i < 4; i++) {
          key('KeyV');
          onMark(lane);
          readCard((learn ? 1.8 : 0.81) * speed, learn);
        }
        times.push(split());
        editTape(lane);
        cancelNoise((learn ? 1.12 : 0.38) * speed);
        splice((learn ? 1.25 : 0.63) * speed);
        times.push(split());
        send();
        if (miss) {
          cross(1);
          step(3);
          send();
          if (!l.missed) throw Error('expected missed');
          cross(1, true);
          send();
        }
        cross(lane ? 0 : 1);
        send();
        if (!l.unlocked) throw Error('B ' + JSON.stringify([l.status, g.mode, n.player.pos, l.count]));
        const { X } = n.level.plan;
        go(X(10.53), 7.49);
        go(X(10.53), 3.61);
        if (g.mode !== 'signOff' || !d.ready) throw Error(g.mode);
        return { seed, learn, lane, speed, miss, split: times, clear: split(), seen: l.count };
      },
      [seed, learn, lane, speed, miss],
    );
    console.log(JSON.stringify(out));
    if (!lane) assert.equal(out.seen, 0);
  }
  console.log(
    'air end',
    await run(() => {
      step(11);
      return [g.mode, n.progress.clears];
    }),
  );
}
