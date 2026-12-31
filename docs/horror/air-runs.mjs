import { pilot, setup } from './air-pilot.mjs';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => {
  console.log(e.stack);
  errors.push(e.message);
});
page.on('console', (m) => {
  if (m.type() === 'error') {
    console.log(m.text());
    errors.push(m.text());
  }
});
await page.route('**/*', (r) => {
  const url = new URL(r.request().url());
  if (url.hostname.startsWith('fonts.')) return r.fulfill({ body: '', contentType: 'text/css' });
  const file =
    url.hostname === 'cdn.jsdelivr.net'
      ? 'node_modules/three/' + url.pathname.split('0.160.0/')[1]
      : url.pathname.slice(1) || 'index.html';
  return r.fulfill({ path: resolve(file) });
});
const dir = process.env.SHOTS || 'screenshots/broadcast';
mkdirSync(dir, { recursive: true });
const run = (fn, arg) => page.evaluate(fn, arg);
const shot = async (name) => {
  console.log(
    name,
    await run(() => {
      const n = __noclip,
        g = n.game;
      n.render();
      return [
        g.mode,
        g.levelT.toFixed(3),
        n.entity.state,
        n.level.link?.count,
        document.getElementById('prompt').textContent,
      ];
    }),
  );
  assert.ok(
    await run(() => {
      const el = document.querySelector('#air-desk');
      if (el.hidden) return true;
      const b = el.getBoundingClientRect();
      return (
        b.left >= 0 &&
        b.right <= innerWidth &&
        b.top >= 0 &&
        b.bottom <= innerHeight &&
        el.scrollWidth <= el.clientWidth + 1
      );
    }),
    'panel fits ' + name,
  );
  await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 93 });
};
try {
  await page.goto('http://127.0.0.1:8874/?test&level=4&seed=1996');
  await page.waitForFunction(() => window.__booted);
  await page.click('#btn-start');
  await page.waitForFunction(() => __noclip.game.mode === 'air');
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
    const out = { duration: a.voice.duration, rate: original.playbackRate.value, context: m.ctx.state, peaks };
    step(2);
    if (a.spoken !== original || g.mode !== 'dead') throw Error('repeat');
    key('KeyR');
    step(0.2);
    if (!a.disposed || n.level.audio === a || n.level.desk.count || document.querySelectorAll('#air-desk').length !== 1)
      throw Error('retry');
    return out;
  });
  console.log('headset + master', voice);
  assert.ok(voice.peaks.every((v) => v > 0.001));
  await run(() => {
    start(1996);
    door();
    panel();
    playKeys(patchKeys().slice(0, 15), 0.35);
  });
  await shot('20-patch');
  await run(() => {
    start(1996);
    door();
    panel();
    patch();
    for (let i = 0; i < 8; i++) {
      step(0.6);
      reply();
      step(0.8);
    }
    step(0.71);
    const n = __noclip,
      t = n.level.link.now;
    n.pause();
    step(2);
    if (t !== n.level.link.now || !document.querySelector('#air-desk').hidden) throw Error('pause');
    n.resume();
    step();
    if (document.querySelector('#air-desk').hidden) throw Error('resume');
  });
  await shot('21-talk');
  await run(() => {
    step(0.68);
    talk();
    enterLane();
    look(__noclip.level.plan.X(3.45), 33, 0.33);
  });
  await shot('22-lane');
  await run(() => {
    onMark();
    readCard();
    onMark();
    readCard();
    onMark();
    key('KeyA');
    step(0.25);
  });
  await shot('23-slate');
  await run(() => {
    key('KeyV');
    look(__noclip.level.plan.X(4.32), 28.84, 1.56);
  });
  await shot('27-line');
  await run(() => send());
  await run(() => {
    key('KeyV');
    send();
    const c = __noclip.level.desk.card;
    playKeys(
      c.code.slice(c.input.length).map((v) => ['', 'KeyA', 'KeyS', 'KeyD'][v]),
      0.8,
    );
    onMark();
    step(0.2);
  });
  await shot('26-fourth');
  await run(() => {
    readCard();
    editTape();
    step(0.25);
  });
  await shot('28-phase');
  await run(() => {
    cancelNoise();
    playKeys(spliceKeys().slice(0, 7), 0.4);
  });
  await shot('24-edit');
  await run(() => {
    start(4);
    door();
    panel();
    patch();
    talk();
    go(9, 45);
    send();
    enterLane(1);
    onMark(1);
    readCard();
    step(1);
    look(__noclip.level.plan.X(9.5), 32.35, 1);
  });
  await shot('25-studio');
  // Declared event cadence scenarios, not human playtest data.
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
  assert.deepEqual(errors, []);
  console.log('PASS');
} finally {
  await browser.close();
}
