import { chromium } from 'playwright-core';
import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--disable-logging', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (err) => {
  console.error(err.stack);
  errors.push(err.message);
});
page.on('console', (m) => {
  if (m.type() === 'error') {
    console.error(m.text());
    errors.push(m.text());
  }
});
// 테스트가 네트워크 상태에 좌우되지 않도록 동일 버전 엔진을 로컬에서 제공한다.
await page.route('**/*', async (r) => {
  const u = new URL(r.request().url());
  if (u.hostname.startsWith('fonts.')) return r.fulfill({ body: '', contentType: 'text/css' });
  const path =
    u.hostname === 'cdn.jsdelivr.net'
      ? 'node_modules/three/' + u.pathname.split('0.160.0/')[1]
      : u.pathname.slice(1) || 'index.html';
  if (!existsSync(path)) {
    errors.push('missing ' + path);
    return r.abort();
  }
  return r.fulfill({ path: resolve(path) });
});
const url = 'http://127.0.0.1:8765/';
const run = (fn) => page.evaluate(fn);
const open = async (query = '?test&seed=1996') => {
  await page.goto(url + query);
  await page.waitForFunction(() => window.__booted, null, { timeout: 25000 });
};
try {
  await open('');
  await page.click('[data-action="settings"]');
  await page.click('[data-tab="audio"]');
  await page.click('[data-setting="captions"]:visible');
  await page.keyboard.press('Escape');
  await page.click('#btn-start');
  await page.click('[data-yn=yes]');
  await page.waitForSelector('#hud:visible');
  // 일반 모드에서 상대 이동과 잠금 거절 후의 창 좌표를 모두 실제 Player로 검증한다.
  const checkLook = async (locked) => {
    const delta = await page.evaluate(async (locked) => {
      const { Player } = await import('/src/player/player.js');
      const original = Player.prototype.look;
      let yaw = 0, pitch = 0;
      Player.prototype.look = function (...args) {
        const before = [this.yaw, this.pitch];
        original.apply(this, args);
        yaw += this.yaw - before[0];
        pitch += this.pitch - before[1];
      };
      try {
        const move = (clientX, clientY, movementX, movementY) =>
          document.dispatchEvent(new MouseEvent('mousemove', { clientX, clientY, movementX, movementY }));
        move(400, 250, 0, 0);
        yaw = pitch = 0;
        if (locked) move(400, 250, 100, -50);
        else move(500, 200, 0, 0);
        return [document.pointerLockElement?.id ?? null, yaw.toFixed(3), pitch.toFixed(3)];
      } finally {
        Player.prototype.look = original;
      }
    }, locked);
    assert.deepEqual(delta, [locked ? 'game' : null, '-0.220', '0.110']);
  };
  const locked = await run(() => !!document.pointerLockElement);
  await checkLook(locked);
  if (locked) {
    await run(() => document.exitPointerLock());
    await page.waitForSelector('#screen-pause:visible');
    await run(() => { document.querySelector('#game').requestPointerLock = () => Promise.reject(new Error('denied')); });
    await page.click('#btn-resume');
    await checkLook(false);
  }
  console.log('mouse look pass', locked ? 'locked + rejected on resume' : 'unlocked');
  await page.keyboard.down('w');
  await page.waitForTimeout(700);
  await page.keyboard.up('w');
  await page.keyboard.press('f');
  assert.equal(await run(() => !!window.__noclip), false);
  assert.equal(await run(() => JSON.parse(localStorage['noclip.settings']).captions), 1);
  console.log('normal menu, insert, settings, boot pass');
  await open();
  await page.click('#btn-start');
  await page.keyboard.down('w');
  await page.waitForFunction(() => __noclip.player.vel.length() > 1);
  await page.keyboard.up('w');
  await page.keyboard.press('f');
  await page.keyboard.press('v');
  await page.keyboard.press('Escape');
  assert.equal(await run(() => __noclip.game.mode), 'paused');
  await page.click('#btn-resume');
  assert.equal(await run(() => __noclip.game.mode), 'playing');
  console.log('input, scan, pause/resume pass');
  const results = await run(() => {
    const n = __noclip,
      g = n.game,
      p = n.player;
    const check = (s, msg) => {
      if (!s) throw Error(msg + ' lvl ' + g.levelIndex + ' ' + g.level.seed);
    };
    const tick = (k = 1) => {
      for (let i = 0; i < k; i++) {
        g.time += 0.05;
        n.update(0.05);
      }
    };
    const read = (it) => {
      p.pos.set(it.x, 0, it.z);
      p.vel.set(0, 0);
      n.level.collide(p.pos, 0.32);
      p.yaw = Math.atan2(p.pos.x - it.x, p.pos.z - it.z);
      p.pitch = Math.atan2(it.y - 1.62, Math.hypot(p.pos.x - it.x, p.pos.z - it.z));
      tick();
      check(g.target === it, 'target ' + it.type);
      n.interact();
    };
    check(n.settings.captions === 1 && !n.audio.mic.on, 'settings');
    const clears = [];
    for (let i = 0; i < 4; i++) {
      const l = n.level;
      check(g.levelIndex === i, 'transition');
      n.entity.grace = 1000;
      p.keys.clear();
      tick(5);
      if (l.wrap) check(n.entity.active && !n.entity.chasing && n.entity.cfg.kind === 'backflow','dry spawn');
      read(l.items.find((o) => o.type === 'note'));
      check(g.mode === 'reading', 'note');
      const time = g.levelT;
      tick(3);
      check(g.levelT === time, 'reading freeze');
      n.pause();
      n.resume();
      n.interact();
      read(l.items.find((o) => o.type === 'tape'));
      check(g.mode === 'reading' && n.recording.archive.includes(i), 'tape');
      n.interact();
      read(l.items.find((o) => o.type === 'water'));
      if (!l.wrap) {
        read(l.items.find((o) => o.type === 'battery'));
        for (const it of l.items.filter((o) => o.type === l.theme.goal.item)) {
          read(it);
          if (i === 3) {
            tick();
            check(n.entity.shedReady === (g.have > 1), 'breaker threshold');
            check(n.entity.peel === 0, 'offscreen peel');
          }
        }
        check(l.exit.unlocked && g.have === 3, 'objective');
        if (i === 3) {
          tick(65);
          check(
            l.items.filter(it => it.type === 'breaker').every(o => l.fixtures.isLit(o.cell)),
            'breaker',
          );
        }

      }
      p.pos.set(l.exit.x, 0, l.exit.z);
      p.pitch = 0;
      tick();
      if (!l.wrap) n.interact();
      check(g.mode === 'transition', 'exit');
      clears.push([i, l.seed, g.have, g.notes.size]);
      tick(l.wrap ? 65 : 37);
    }
    check(g.mode === 'ending' && n.progress.unlocked === 3, 'ending');
    return clears;
  });
  console.log('assisted clears', results);
  assert.equal(await run(() => !!__noclip.game.postscript), true);
  await page.click('#btn-again');
  await page.click('[data-action=tapes]');
  assert.equal(await page.locator('#tapes-row .tape').count(), await run(() => __noclip.menu.levels.length + 1));
  assert.equal(await page.locator('.tape[data-index="4"].locked').count(), 0);
  assert.match(await page.innerText('.tape[data-archive]'), /무인 녹화/);
  await page.click('.tape[data-archive]');
  assert.equal(
    await run(() => {
      __noclip.game.postscript(24);
      return __noclip.recording.stage.figure.visible;
    }),
    true,
  );
  console.log('recovered tape replay pass');
  await open();
  assert.equal(await run(() => __noclip.progress.unlocked), 3);
  await page.click('#mi-continue');
  assert.equal(await run(() => __noclip.game.levelIndex), 3);
  console.log('continue pass');
  // 텍스처 요청과 WebGL 컴파일까지 확인한다. 카메라 밖에서 상태만 갱신하면 셰이더 오류를 놓친다.
  await page.waitForFunction(() => __noclip.entity.head.getObjectByName('smiler-face')?.material.map.image?.width > 0);
  console.log(
    await run(() => {
      const n = __noclip,
        g = n.game,
        p = n.player;
      const tick = (k = 1) => {
        for (let i = 0; i < k; i++) {
          g.time += 0.05;
          n.update(0.05);
        }
      };
      const fired = new Set();
      for (const i of [0, 1, 2, 3]) {
        n.startGame(i);
        n.entity.grace = 1e5;
        n.view(0);
        tick(3);
        const d = n.recording;
        for (const s of n.events) {
          if (fired.has(s.id) || !s.levels.includes(i)) continue;
          if (s.id === 'seat') {
            n.view(2);
            tick(2);
            p.yaw += Math.PI;
            tick();
            if (!d.seatReady) throw Error('seat gaze');
          } else {
            n.view(0);
            tick();
          }
          if (s.id === 'pass') n.spawn(0.88);
          for (let j = 0; j < 24; j++) {
            // 추격 시작 시 가짜 물결을 취소하므로 여기서는 사건만 독립적으로 재생한다.
            if (i === 2) n.entity.reset(n.level);
            if (!n.force(s.id)) {
              const c = n.level.lamps[(j * 57) % n.level.lamps.length];
              p.pos.set(c.x, 0, c.z);
              p.yaw += 1.3;
              tick();
              continue;
            }
            if (s.id === 'splice') d.travel += 3;
            d.still = 1;
            const cur = d.current;
            for (let j = 0; j < 190 && d.current; j++) d.act(0.05);
            if (cur.began) fired.add(s.id);
            d.cancel();
            break;
          }
        }
      }
      if (fired.size !== n.events.length)
        throw Error('missed ' + n.events.filter((x) => !fired.has(x.id)).map((s) => s.id));
      for (const i of [0, 1, 2, 3]) {
        for (let v = 0; v < 3; v++) {
          n.startGame(i);
          tick();
          if (!n.spawn(0.52)) throw Error('spawn');
          n.caught(v);
          tick(11);
          if (i === 2) n.render();
          if (i === 3) {
            const face = n.entity.head.getObjectByName('smiler-face');
            if (!face || face.morphTargetInfluences[0] < 0.99) throw Error('smiler expression');
            n.render();
          }
          tick(19);
          if (g.mode !== 'dead') throw Error('capture');
          n.retry();
          tick(2);
          if (g.mode !== 'playing' || g.level.seed !== 1996 || n.entity.active !== (i === 2) || n.entity.chasing) throw Error('retry');
        }
      }
      n.startGame(2,1996);
      const pool = n.level, b = n.entity;
      const rim = pool.layout.crossings.at(-1);
      const bank = pool.layout.deck[pool.layout.deck.indexOf(rim)+1];
      if (rim < 0) throw Error('missing test rim');
      p.pos.set(pool.grid.centerX(rim),0,pool.grid.centerZ(rim));
      p.yaw = 0;
      tick(12);
      n.render();
      if (!b.active || !b.chasing || b.phase < 1) throw Error('water trigger');
      p.pos.set(pool.grid.centerX(bank),0,pool.grid.centerZ(bank));
      let climbing = false;
      for(let j=0; j<360 && g.mode==='playing'; j++) {
        tick();
        if(b.climbT > 0 && !climbing) { n.render(); climbing=true; }
      }
      if (!climbing || b.swim || g.mode!=='caught') throw Error('bank chase '+g.mode);
      tick(33);
      n.retry();
      if (!b.active || b.chasing || b.disturbed || b.progress || b.ashore) throw Error('pool reset');
      n.startGame(3);
      n.view(0);
      p.pitch = .25;
      if (!n.spawn(1.12)) throw Error('smiler spawn');
      const smiler = n.entity;
      const skin = smiler.head.getObjectByName('smiler-face').parent;
      const skull = smiler.head.getObjectByName('smiler-inner');
      g.have = 1;
      tick(2);
      if (skull.visible || !skin.visible || smiler.peel) throw Error('early peel');
      g.have = 2;
      tick(19);
      n.render();
      if (!p.focused) throw Error('lost camera');
      const lockedYaw = p.yaw, anchor = p.pos.clone();
      document.dispatchEvent(new MouseEvent('mousemove', {movementX: 440, movementY: 80}));
      if (p.yaw !== lockedYaw) throw Error('turned during reveal');
      p.keys.add('KeyW');
      if (!smiler.grips.every(grip=>grip.hand.morphTargetInfluences[1]>.999)) throw Error('lost pinch');
      tick(6);
      n.render();
      p.keys.delete('KeyW');
      if (anchor.distanceTo(p.pos) > .001) throw Error('walked through reveal');
      if (!skull.visible || !skin.visible || !smiler.grips[0].fringe.visible || smiler.grips[1].fringe.visible) {
        throw Error('first cheek');
      }
      const hold = smiler.peel;
      n.pause();
      tick(3);
      if (smiler.peel !== hold) throw Error('paused peel');
      n.resume();
      tick(7);
      n.render();
      if (smiler.grips[0].fringe.visible || !smiler.grips[1].fringe.visible) throw Error('second cheek');
      tick(16);
      n.render();
      if (p.focused || !smiler.chasing) throw Error('no chase');
      const freeYaw = p.yaw;
      p.look(100,0,.002);
      if (p.yaw === freeYaw) throw Error('camera stuck');
      if (!skull.visible || skin.visible || smiler.peel !== 1) throw Error('smiler reveal');
      if (smiler.grips.some(g=>g.fringe.visible || g.hand.morphTargetInfluences.some(v=>v!==0))) {
        throw Error('stuck hand');
      }
      tick(78);
      if (g.mode !== 'dead' || skin.visible) throw Error('post-peel chase ' + g.mode + ' ' + smiler.dist);
      n.retry();
      if (g.have || smiler.peel || skull.visible || !skin.visible) throw Error('peel reset');
      n.startGame(0);
      tick();
      n.spawn(2);
      n.entity.hear(p.pos.x, p.pos.z, 17, n.level);
      tick();
      if (!n.entity.chasing) throw Error('chase');
      tick(55);
      if (g.mode !== 'dead') throw Error('physical death ' + g.mode);
      return ['director', ...fired, '12 death variants + hound chase + molt focus, peel, pause, chase and reset'];
    }),
  );
  await page.keyboard.press('r');
  assert.equal(await run(() => __noclip.game.mode), 'playing');
  assert.deepEqual(errors, []);
  console.log('PASS');
} finally {
  await browser.close();
}
