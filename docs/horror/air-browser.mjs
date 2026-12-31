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
  await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 93 });
};
try {
  await page.goto('http://127.0.0.1:8874/?test&level=4&seed=1996');
  await page.waitForFunction(() => window.__booted);
  await run(setup);
  await run(() => {
    start(1996);
    look(10.6, 54.3, 1.36);
  });
  await shot('01-entry');
  await run(() => {
    go(11.7, 52.2);
    go(10.22, 51.6);
    send();
    step(3.6);
    look(10.58, 49.4, 1.31);
  });
  await shot('02-test');
  await run(() => {
    step(3.6);
    go(12, 50.9);
    go(12, 46.6);
    look(10.9, 42, 1.93);
  });
  await shot('03-control');
  await run(() => {
    go(12, 43);
    send();
    go(12, 38);
    look(13.06, 32);
    step(0.85);
  });
  await shot('04-studio');
  await run(() => {
    go(12, 43);
    send();
    look(13.31, 37.62, 1.61);
    step(4.25);
  });
  await shot('05-cue');
  await run(() => {
    step(2);
    look(12, 38, 1.39);
  });
  await shot('06-mark');
  await run(pilot);
  console.log(await run(() => [__noclip.level.link.input, __noclip.entity.target, __noclip.stats()]));
  await run(() => {
    const n = __noclip,
      g = n.game;
    start(4);
    door();
    sideRun();
  });
  await shot('07-A');
  console.log(
    'stealth',
    await run(() => {
      const n = __noclip;
      send();
      const t = cross(1);
      return [t, n.level.link.age, n.level.link.count, n.level.link.status];
    }),
  );
  await shot('08-B');
  await run(() => {
    send();
    const p = __noclip.level.plan;
    go(p.X(10.53), 7.49);
    go(p.X(10.53), 3.61);
    step(1);
  });
  await shot('09-tail');
  assert.equal(await run(() => __noclip.game.mode), 'signOff');
  assert.equal(await run(() => __noclip.level.link.count), 0);
  await run(() => step(6.8));
  await shot('10-last');
  await run(() => step(3));
  await shot('11-end');
  console.log('win', await run(() => [__noclip.game.mode, __noclip.progress.clears, __noclip.level.link.count]));
  await run(() => {
    key('KeyR');
    step(1);
  });
  assert.equal(await run(() => __noclip.game.mode), 'air');
  await run(() => {
    start(7);
    door();
    go(12, 43);
    send();
    go(12, 34.51);
    look(12, 39);
    step(9.4);
  });
  await shot('12-contact');
  await run(() => step(5));
  await shot('13-dead');
  assert.equal(await run(() => __noclip.game.mode), 'dead');
  await page.keyboard.press('r');
  console.log('retry', await run(() => [__noclip.level.seed, __noclip.game.mode, __noclip.level.link.now]));
  assert.deepEqual(await run(() => [__noclip.level.seed, __noclip.game.mode, __noclip.level.link.now]), [7, 'air', 0]);
  await run(() => {
    start(1996);
    door();
    go(12, 43);
    send();
    go(12, 30.51);
    step(0.6);
    send();
    look(12, 35);
    if (!__noclip.level.covered) throw Error('막 닫기');
    go(12, 27.4);
    look(12, 33, 1.81);
    step(4);
  });
  await shot('18-curtain');
  console.log(
    'curtain',
    await run(() => {
      const n = __noclip;
      for (let i = 0; i < 650 && n.level.covered; i++) step();
      if (n.level.covered || n.game.mode !== 'air')
        throw Error('큐맨이 막을 열지 않음 ' + JSON.stringify(n.entity.pose()));
      const past = n.level.link.output.tick;
      step(0.38);
      return [past, n.level.link.input.tick, n.entity.state, n.entity.pos];
    }),
  );
  await shot('19-curtain');
  const timing = await run(() => {
    const n = __noclip,
      g = n.game,
      results = [];
    for (const fps of [30, 60, 120]) {
      start(4);
      door();
      sideRun();
      const l = n.level.link;
      send();
      send();
      const until = (target) => {
        while (l.age < target && l.send != null) {
          g.time += 1 / fps;
          n.update(1 / fps);
        }
      };
      until(120);
      n.pause();
      step(3);
      if (l.age !== 120) throw Error('pause');
      n.resume();
      // 퍼즐 경계만 분리한 검사. 실제 걷기 완주와 구분한다.
      const q = n.level.plan.stations.B;
      n.player.pos.set(q.x, 0, q.z);
      n.player.vel.set(0, 0);
      until(418);
      send();
      if (l.unlocked) throw Error('early');
      until(420);
      send();
      results.push([fps, l.unlocked]);
      start(4);
      door();
      sideRun();
      send();
      const next = n.level.link;
      n.player.pos.set(q.x, 0, q.z);
      n.player.vel.set(0, 0);
      for (let i = 0; i < 12 * fps; i++) {
        g.time += 1 / fps;
        n.update(1 / fps);
      }
      send();
      if (next.unlocked || !next.missed) throw Error('12 second boundary');
    }
    return results;
  });
  console.log('timing', timing);
  assert.ok(timing.every((r) => r[1]));
  console.log(
    'miss and return',
    await run(() => {
      const n = __noclip;
      start(35);
      door();
      sideRun();
      send();
      const l = n.level.link;
      cross(1);
      step(3.5);
      send();
      if (!l.missed || l.unlocked || !l.open) throw Error('miss');
      const back = cross(1, true);
      send();
      const trip = cross(0);
      send();
      if (!l.unlocked) throw Error('resend');
      return [back, trip, l.count, n.game.mode];
    }),
  );
  // 두 번째 완주 후 목록으로 돌아가기
  await run(() => {
    const p = __noclip.level.plan;
    go(p.X(10.32), 7.49);
    go(p.X(10.3), 3.6);
    step(11);
    key('Enter');
  });
  assert.equal(await run(() => __noclip.menu.current), 'tapes');
  console.log(
    'air history',
    await run(() => {
      const n = __noclip;
      start(1996);
      door();
      go(12, 43);
      send();
      go(12, 38.32);
      step(0.4);
      n.player.keys.add('KeyC');
      step(0.37);
      look(13, 35);
      const l = n.level.link,
        then = l.input;
      n.player.keys.clear();
      go(12, 43);
      send();
      go(9.3, 44.95);
      send();
      if (l.camera !== 1) throw Error('switch');
      const left = then.tick + 420 - l.now;
      if (left < 1) throw Error('late switch ' + left);
      step(left / 60);
      if (
        l.output !== then ||
        !l.output.door ||
        n.level.door ||
        !l.output.seen ||
        l.output.camera !== 0 ||
        l.output.p.crouch < 0.91
      )
        throw Error('wrong history');
      return {
        input: l.input.tick,
        output: l.output.tick,
        yaw: l.output.p.yaw,
        crouch: l.output.p.crouch,
        channel: [l.camera, l.output.camera],
        door: [l.input.door, l.output.door],
        target: n.entity.target,
      };
    }),
  );
  await run(() => look(8.27, 43.48, 2.48));
  await shot('14-switch');
  await run(() => {
    start(1996);
    go(12.29, 55.6);
    __noclip.player.keys.add('KeyC');
    look(14, 50);
    step(0.57);
    window.before = __noclip.level.link.input;
  });
  await shot('15-input');
  await run(() => {
    __noclip.player.keys.clear();
    go(14.9, 51.52);
    look(14.85, 49.92, 1.74);
    step((before.tick + 420 - __noclip.level.link.now) / 60);
  });
  assert.ok(await run(() => __noclip.level.link.output === before));
  await shot('16-output');
  console.log(
    'GPU memory after ten retries',
    await run(() => {
      const n = __noclip,
        g = n.game,
        r = n.renderer,
        out = [];
      for (let i = 0; i <= 10; i++) {
        if (i) n.retry();
        step(8);
        n.render();
        out.push([
          r.info.memory.geometries,
          r.info.memory.textures,
          r.info.programs.length,
          g.audio.mixer.channels.length,
        ]);
      }
      if (out.at(-1).some((v, k) => v > out[2][k] + 2)) throw Error('leak ' + JSON.stringify(out));
      return out;
    }),
  );
  console.log(
    'monitor performance',
    await run(() => {
      const n = __noclip,
        gl = n.renderer.getContext();
      const read = new Uint8Array(4);
      gl.getExtension('WEBGL_debug_renderer_info');
      const bench = (off) => {
        n.level.feeds.disabled = off;
        const ts = [];
        for (let i = 0; i < 12; i++) {
          const t = performance.now();
          step(1 / 60);
          n.render();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, read);
          if (i > 1) ts.push(performance.now() - t);
        }
        return { mean: ts.reduce((a, b) => a + b) / ts.length, median: ts.sort((a, b) => a - b)[5] };
      };
      return { gpu: gl.getParameter(37446), off: bench(true), on: bench(false), memory: n.stats() };
    }),
  );
  for (const [unlocked, count, recovery] of [
    [0, 0, 0],
    [3, 0, 2],
    [3, 1, 4],
  ]) {
    await run(
      ([unlocked, count, recovery]) => {
        localStorage.setItem(
          'noclip.progress',
          JSON.stringify({ unlocked, clears: { 3: count }, best: { 3: 155 }, seen: { 3: true } }),
        );
        localStorage.setItem('noclip.recovery', JSON.stringify([0, 1, 2, 3].slice(0, recovery)));
      },
      [unlocked, count, recovery],
    );
    await page.reload();
    await page.waitForFunction(() => window.__booted);
    await page.click('[data-action=tapes]');
    const shelf = await run(() =>
      Array.from(document.querySelectorAll('.tape'), (e) => e.classList.contains('locked')),
    );
    console.log('profile', unlocked, count, recovery, shelf);
    assert.equal(shelf.length, await run(() => __noclip.menu.levels.length + 1));
    assert.equal(shelf[5], true);
    assert.equal(shelf[4], !count);
    assert.equal(shelf.at(-1), recovery !== 4);
    if (!count) {
      await page.click('.tape[data-index="4"]');
      assert.equal(await run(() => __noclip.game.mode), 'title');
      await run(() => {
        const n = __noclip;
        n.startGame(3, 21);
        n.game.go('ending');
      });
      assert.match(await page.innerText('#end-text'), new RegExp('복구한 채널 ' + recovery + '/4'));
    } else {
      await page.hover('.tape[data-index="3"]');
      await page.keyboard.press('ArrowRight');
      await shot('17-shelf');
      await page.keyboard.press('Enter');
      assert.equal(await run(() => __noclip.game.mode), 'air');
      await run(() => {
        __noclip.pause();
      });
      await page.click('#btn-quit');
      assert.deepEqual(await run(() => [__noclip.game.mode, __noclip.progress.best[3], ...__noclip.game.archive]), [
        'title',
        155,
        0,
        1,
        2,
        3,
      ]);
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS');
} finally {
  await browser.close();
}
