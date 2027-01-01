import assert from 'node:assert/strict';
import fs from 'node:fs';
import { course } from './chase-path.mjs';
export default async function ({ page, run, press, out, shot }) {
  const saved = {
    unlocked: 3,
    best: { 0: 64, 3: 92, 4: 35, 5: 170 },
    clears: { 0: 8, 1: 6, 2: 3, 3: 3, 4: 6, 5: 1 },
    seen: { 1: true, 5: true },
    extra: 'keep',
  };
  await run((save) => {
    localStorage.setItem('noclip.progress', JSON.stringify(save));
    localStorage.setItem('noclip.recovery', '[0,1,2,3]');
    localStorage.setItem('noclip.sens', '1.45');
    Object.assign(g.progress, save);
    g.archive = [0, 1, 2, 3];
    window.drive = () => {
      const lv = g.level,
        target = path[idx];
      if (!target) throw Error('path ended');
      let [x, z] = target;
      if (window.pace === 1 || pace === 3) {
        if (p.stamina < 0.08) fast = false;
        const restart = lane === 2 || lane === 6 ? 0.75 : 0.77;
        if (p.stamina > restart) fast = true;
      }
      if (pace === 2 || (pace && fast)) p.keys.add('ShiftLeft');
      else p.keys.delete('ShiftLeft');
      p.keys.add('KeyW');
      aim(x, z);
      // 방음 통로에서 합류한 뒤 장갑 경고 150ms 후 옆으로 꺾는다.
      const contact = g.entity.contact;
      if (pace === 3 && contact >= 9 && contact < 34 && p.pos.z < 5 && p.pos.x < 24)
        aim(p.pos.x, p.pos.z - 2);
      tick();
      if (Math.hypot(p.pos.x - x, p.pos.z - z) < 0.45) idx++;
      const l = lv.link;
      if (l.now < 420 ? l.output !== null : l.output.tick !== l.now - 420) throw Error('delay');
      if (g.entity.dist < 6) close++;
      if (l.output?.seen) onAir++;
      if (g.mode === 'air' && l.now % 40 === 0) n.render();
    };
    window.beginRun = ([seed, lane, pace]) => {
      n.startGame(4, seed);
      Object.assign(window, { lane, pace, fast: true, idx: 0, close: 0, onAir: 0, lv: g.level });
      return lv.plan.side;
    };
  }, saved);
  async function start(seed, lane, pace) {
    const side = await run((a) => beginRun(a), [seed, lane, pace]);
    await run((a) => (window.path = a), course({ X: (x) => 12 + side * (x - 12) }, lane));
  }
  await start(1996, 0, 0);
  await run(async () => {
    await lv.audio.voiceReady;
    await g.audio.mixer.ctx.resume();
  });
  await run(() => {
    tick(43);
    n.render();
  });
  await shot('entry');
  await start(1996, 0, 0);
  await run(async () => {
    await lv.audio.voiceReady;
    while (lv.link.now < 419) drive();
  });
  assert.equal(await run(() => lv.link.output), null);
  await run(() => {
    n.pause();
    tick(100);
  });
  assert.equal(await run(() => lv.link.now), 419);
  await run(() => {
    n.resume();
    drive();
  });
  assert.equal(await run(() => lv.link.output.tick), 0);
  await run(() => {
    for (let i = 0; i < 1100 && g.mode === 'air' && !g.entity.contact; i++) drive();
    aim(g.entity.pos.x, g.entity.pos.z);
    tick(4);
  });
  await shot('warning');
  await run(() => {
    while (g.mode === 'air' && lv.link.now < 1600) drive();
  });
  console.log('capture', await run(() => [g.mode, g.levelT, lv.trace.slice(-2), guard]));
  assert.equal(await run(() => g.mode), 'cut');
  await run(() => tick(18));
  assert.equal(await run(() => !!lv.audio.spoken), false);
  const voice = await run(async () => {
    tick(1);
    const a = lv.audio,
      m = g.audio.mixer,
      meters = [a.headset, m.compressor].map((node) => {
        const meter = m.ctx.createAnalyser();
        node.connect(meter);
        return meter;
      });
    const src = a.spoken,
      peaks = [0, 0],
      buf = new Float32Array(2048);
    for (let i = 0; i < 52; i++) {
      await new Promise((r) => setTimeout(r, 16));
      meters.forEach((meter, j) => {
        meter.getFloatTimeDomainData(buf);
        peaks[j] = Math.max(peaks[j], ...buf.map(Math.abs));
      });
      tick();
    }
    return { peaks, once: a.spoken === src };
  });
  console.log('voice', voice);
  assert.ok(voice.once && voice.peaks.every((x) => x > 0.001));
  await run(() => tick(111));
  await shot('dead');
  assert.equal(await run(() => g.mode), 'dead');
  await press('r');
  assert.deepEqual(
    await run(() => [
      g.mode,
      g.level.seed,
      g.level.link.now,
      g.tape.elapsed,
      g.tape.deaths,
      g.entity.active,
      lv.audio.disposed,
      !!document.querySelector('#air-desk'),
    ]),
    ['air', 1996, 0, 0, 1, false, true, false],
  );
  let wins = 0;
  for (const [seed, lane, pace] of [
    [1996, 0, 1],
    [4, 2, 1],
    [35, 6, 1],
    [73, 0, 1],
    [1996, 7, 1],
    [1996, 7, 3],
    [4, 1, 2],
    [1996, 0, 2],
  ]) {
    if (!wins)
      await run(() => {
        Object.assign(window, { lv: g.level, idx: 0, fast: true, pace: 1, close: 0, onAir: 0 });
      });
    else await start(seed, lane, pace);
    const snap = seed === 1996 && lane === 0 && pace === 1;
    if (snap)
      for (const [t, id] of [
        [216, 'studio'],
        [594, 'lane'],
        [944, 'junction'],
        [1120, 'reels'],
        [1466, 'return'],
        [1640, 'turn'],
        [1840, 'news'],
        [2310, 'booth'],
        [2560, 'hall'],
        [2990, 'hall-return'],
        [3160, 'bend'],
        [3360, 'archive'],
        [4020, 'dispatch'],
        [4380, 'exit'],
      ]) {
        await run((t) => {
          while (g.mode === 'air' && lv.link.now < t) drive();
        }, t);
        await shot(id);
        if (id === 'return')
          assert.ok(
            await run(() => {
              const age = lv.link.now - lv.feeds.targets.get('program').sampleTick;
              return age >= 420 && age < 425;
            }),
          );
      }
    if (snap) assert.ok(await run(() => lv.feeds.targets.get('program').sampleTick >= 0));
    const info = await run(() => {
      while (g.mode === 'air' && lv.link.now < 6800) drive();
      n.render();
      return {
        seed: lv.seed,
        mode: g.mode,
        side: lv.plan.side,
        time: g.levelT,
        near: close / 60,
        seen: onAir / 60,
        attacks: lv.trace.filter((v) => v[1] === '장갑' && v[8] === 1).length,
        trace: lv.trace,
        idx,
        pos: p.pos,
        stats: n.stats(),
        guard,
      };
    });
    const { trace, ...brief } = info;
    if (!info.attacks) console.log(trace.filter((t) => t[1] === '장갑').slice(0, 2));
    fs.writeFileSync(out + '/run-' + [seed, lane, pace].join('-') + '.json', JSON.stringify(info));
    console.log('route', brief.seed, lane, brief.mode, brief.time, brief.near, brief.attacks, brief.pos);
    assert.ok(info.attacks > 0);
    assert.equal(info.mode, pace === 2 || (lane === 7 && pace !== 3) ? 'cut' : 'signOff');
    if (snap) {
      assert.ok(info.time > 70 && info.time < 85);
      assert.ok(trace.some((v) => v[1] === '장갑' && v[3] > 46 && v[2] > 29));
    }
    if (info.mode === 'signOff') {
      wins++;
      await run(() => tick(500));
      if (snap) await shot('mic');
      await run(() => tick(160));
      if (snap) await shot('clear');
      await press('Enter');
      assert.equal(await run(() => g.mode), 'title');
    }
    const progress = await run(() => JSON.parse(localStorage.getItem('noclip.progress')));
    assert.deepEqual(progress, {
      ...saved,
      seen: { ...saved.seen, 4: true },
      clears: { ...saved.clears, 4: saved.clears[4] + wins },
    });
    assert.deepEqual(
      await run(() => [localStorage.getItem('noclip.recovery'), localStorage.getItem('noclip.sens'), guard]),
      ['[0,1,2,3]', '1.45', { lock: 0, mouse: 0 }],
    );
  }
}
