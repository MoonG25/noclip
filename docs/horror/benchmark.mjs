import { chromium } from 'playwright-core';
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--disable-logging'],
});
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log(e));
  page.on('requestfailed', (r) => console.log('fail', r.url()));
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text());
  });
  const port = Number(process.env.NOCLIP_TEST_PORT || 8766);
  await page.goto('http://127.0.0.1:' + port + '/?classic&test&seed=1996', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__booted, null, { timeout: 25000 });
  console.log(
    'boot',
    await page.evaluate(() => {
      let gl = __noclip.renderer.getContext();
      gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(37446);
    }),
  );

  for (const q of [1, 0, 2]) {
    for (const i of [0, 1, 2, 3]) {
      const res = await page.evaluate(
        async ([q, i]) => {
          const n = __noclip;
          n.settings.quality = q;
          n.applySettings();
          n.startGame(i);
          n.view(i === 1 ? 3 : 0);
          n.entity.grace = 1000;
          n.recording.ready = 1000;
          const wait = () => new Promise(requestAnimationFrame);
          for (let j = 0; j < 45; j++) await wait();
          let t = performance.now(),
            prev = t,
            ms = [];
          for (let j = 0; j < 360; j++) {
            n.player.yaw += 0.002;
            await wait();
            let now = performance.now();
            ms.push(now - prev);
            prev = now;
            if (now - t > 6500) break;
          }
          return [
            q,
            i,
            ms.length,
            Math.round((10000 * ms.length) / (prev - t)) / 10,
            Math.round(ms.sort((a, b) => a - b)[Math.floor(ms.length * 0.95)]),
            n.stats(),
          ];
        },
        [q, i],
      );
      console.log(JSON.stringify(res));
    }
  }

  const session = await page.context().newCDPSession(page);
  for (let j = 0; j < 36; j++) {
    await page.evaluate(async () => {
      const n = __noclip;
      n.startGame(0);
      n.view(0);
      for (let k = 0; k < 6; k++) await new Promise(requestAnimationFrame);
    });
    if ([0, 3, 7, 11, 23, 35].includes(j)) {
      await session.send('HeapProfiler.collectGarbage');
      const heap = await session.send('Runtime.getHeapUsage');
      console.log(
        'after GC',
        j + 1,
        heap.usedSize,
        await page.evaluate(() => [
          __noclip.stats().textures,
          __noclip.stats().geometries,
          __noclip.renderer.info.programs.length,
        ]),
      );
    }
  }
  // 실제 시계로 첫 사건을 기다렸다가 소리를 낸 지점까지의 추격과 재시작을 잰다.
  await page.click('canvas#game', { force: true });
  console.log('real time', await page.evaluate(async () => {
    const n = __noclip, g = n.game, p = n.player;
    const frame = () => new Promise(requestAnimationFrame);
    n.startGame(0);
    n.view(0);
    while (!n.recording.current?.began && g.levelT < 22) await frame();
    const first = [g.levelT, n.recording.current?.spec.id];
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (!n.spawn(7)) throw Error('obstructed');
    n.entity.hear(p.pos.x, p.pos.z, 17, n.level);
    let prev = performance.now();
    const start = prev, ms = [];
    while (g.mode === 'playing' && performance.now() - start < 7500) {
      await frame();
      const now = performance.now();
      ms.push(now - prev);
      prev = now;
    }
    const caught = prev, state = g.mode, stats = n.stats();
    while (g.mode === 'caught') await frame();
    if (g.mode !== 'dead') throw Error('missed contact');
    const dead = performance.now();
    n.retry();
    await frame();
    await frame();
    return {
      first, state, stats, frames: ms.length, duration: caught - start,
      fps: ms.length * 1000 / (caught - start),
      p95: ms.sort((a, b) => a - b)[Math.floor(ms.length * 0.95)],
      slowest: ms.at(-1), death: dead - caught, restart: performance.now() - dead,
      resumed: g.mode,
    };
  }));
} finally {
  await b.close();
}
