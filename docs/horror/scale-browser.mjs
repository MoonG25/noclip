import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const out = process.env.PROOF || '../scale5-proof';
fs.mkdirSync(out, { recursive: true });
const base = path.resolve(process.env.BASE || '.');
const three = fileURLToPath(new URL('../', import.meta.resolve('three')));
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--mute-audio',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--disable-logging',
  ],
});
const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => {
  errs.push(e.message);
  console.log(e.stack);
});
page.on('console', (e) => {
  if (e.type() === 'error') console.log(e.text().slice(0, 500));
});
await page.addInitScript(() => {
  window.guard = { lock: 0, mouse: 0 };
  Object.defineProperty(Element.prototype, 'requestPointerLock', {
    value() {
      guard.lock++;
      return Promise.reject(Error('blocked'));
    },
  });
  for (const e of ['mousemove','pointermove','pointerdown','mousedown','click','pointerlockchange'])
    window.addEventListener(e, () => guard.mouse++, true);
  window.requestAnimationFrame = () => 1;
});
await page.route('**/*', (r) => {
  const u = new URL(r.request().url());
  if (u.hostname.startsWith('fonts.')) return r.fulfill({ body: '', contentType: 'text/css' });
  if (u.hostname === 'cdn.jsdelivr.net')
    return r.fulfill({ path: path.join(three, u.pathname.split('0.160.0/')[1]) });
  if (u.hostname !== '127.0.0.1') return r.abort();
  return r.fulfill({ path: path.join(base, u.pathname.slice(1) || 'index.html') });
});
const run = (f, a) => page.evaluate(f, a);
const press = (k) => page.keyboard.press(k);
const shot = async (name) => {
  await run(() => __noclip.render());
  await page.screenshot({ path: out + '/' + name + '.jpg', quality: 91 });
};
const boot = async (seed = 1996) => {
  await page.goto('http://127.0.0.1:8871/?test&level=5&seed=' + seed);
  await page.waitForFunction(() => window.__booted, null, { polling: 100, timeout: 15000 });
  await run(() => {
    const n = window.__noclip,
      g = n.game;
    Object.assign(window, {
      n,
      g,
      p: n.player,
      tick: (count = 1) => {
        for (let i = 0; i < count; i++) g.update(1 / 60);
      },
      key: (code, down) =>
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true })),
      aim: (x, z, y = 1.62) =>
        p.look(
          p.yaw - Math.atan2(p.pos.x - x, p.pos.z - z),
          p.pitch - Math.atan2(y - 1.62, Math.hypot(p.pos.x - x, p.pos.z - z)),
          1,
        ),
    });
    const style = document.createElement('style');
    style.textContent = '#titlecard{display:none!important}';
    document.head.append(style);
  });
};
try {
  await boot();
  if (process.env.RUN) {
    const { default: play } = await import('./' + process.env.RUN + '.mjs');
    await play({ run, press, page, shot, boot, out });
  } else {
    await press('Enter');
    console.log(
      await run(() => [
        g.mode,
        n.renderer
          .getContext()
          .getParameter(
            n.renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL,
          ),
      ]),
    );
    await run(() => {
      key('KeyW', true);
      tick(81);
      key('KeyW', false);
      tick(85);
      aim(42, 90, 3.8);
    });
    await shot('start');
    console.log(await run(() => [n.stats(), g.level.trace, p.pos]));
    await run(() => {
      tick(68);
      aim(42, 90, 1.73);
    });
    await shot('impact');
  }
  assert.deepEqual(errs, []);
  const guard = await run(() => window.guard);
  console.log('input guard', guard);
  assert.deepEqual(guard, { lock: 0, mouse: 0 });
} finally {
  await b.close();
}
