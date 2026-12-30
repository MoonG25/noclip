// 실제 Player와 AI를 20 Hz로 진행한다. 시뮬레이션 시간은 플레이어의 공략 시간이 아니다.
// 지도 전체를 아는 조향기다. 순간이동, 무적, 강제 출구 개방을 사용하지 않는다.
import { chromium } from 'playwright-core';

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
      if (p.focused) { tick(); continue; }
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
    const targets = lv.exit.unlocked ? [lv.exit] : lv.items.filter((o) => !o.taken && o.type === lv.theme.goal.item);
    const [target] = targets.map((o) => ({
      o, path: lv.findPath(...lv.cellAt(p.pos.x, p.pos.z), ...lv.cellAt(o.x, o.z)),
    })).sort((a, b) => a.path.length - b.path.length);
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

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-logging'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (err) => { throw err; });
  const port = Number(process.env.NOCLIP_TEST_PORT || 8766);
  await page.goto('http://127.0.0.1:' + port + '/?classic&test');
  await page.waitForFunction(() => window.__booted);
  for (let i = 0; i < 4; i++) {
    for (const mode of (i === 3 ? ['walk', 'light', 'run', 'crouch'] : i === 2 ? ['walk', 'save'] : ['walk'])) {
      console.log(await page.evaluate(walk, [i, mode, Number(process.argv[2] || 1996)]));
    }
  }
} finally {
  await browser.close();
}
