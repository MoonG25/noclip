import fs from 'node:fs';
import assert from 'node:assert/strict';
export function setup() {
  const l = g.level,
    w = l.w;
  window.w = w;
  const log = (window.log = []);
  const info = () =>
    JSON.stringify([
      w.now,
      g.mode,
      p.pos,
      w.goal,
      w.select,
      w.stroke,
      w.hand.state,
      w.hand.lock,
      l.trace?.filter((e) => e[1] !== 'tick').slice(-5),
    ]);
  const fail = (m) => {
    throw Error(m + ' ' + info());
  };
  window.tap = (code) => {
    key(code, true);
    key(code, false);
  };
  window.walk = (x, z, finish = false) => {
    log.push([w.now, 'walk', x, z]);
    const d = () => Math.hypot(p.pos.x - x, p.pos.z - z);
    let i = 0;
    key('KeyW', true);
    while (d() > 0.302 && i++ < 1200 && g.mode === 'model') {
      aim(x, z, 1);
      tick();
    }
    key('KeyW', false);
    tick(25);
    if (!finish && (i >= 1200 || d() > 0.23 || g.mode !== 'model')) fail('blocked ' + [x, z]);
  };
  window.waitFor = (fn, timeout = 600) => {
    let i = 0;
    while (!fn() && i++ < timeout && g.mode === 'model') tick();
    if (!fn()) fail('timeout ' + fn.toString());
  };
  window.face = (x, z, y) => {
    aim(x, z, y);
    tick(2);
  };
  window.pull = (id, kind, i) => {
    const k = w.controls.find((k) => k.kind === kind && k.id === id && k.i === i);
    face(k.x, k.z, 1.2);
    if (l.nearest() !== k) fail('wrong control ' + [id, kind, l.nearest()?.kind]);
    log.push([w.now, 'E', id, kind]);
    tap('KeyE');
  };
  window.balance = () => {
    const mask = Array.from({ length: 32 }, (_, i) => i).find(
      (m) => w.shims.reduce((t, a, j) => t + ((m >> j) & 1) * a, 0) === 50,
    );
    walk(44, 24.68);
    for (let i = 4; i >= 0; i--) {
      if (!(mask & (1 << i))) continue;
      const k = w.controls.find((k) => k.kind === 'shim' && k.i === i);
      walk(k.x, 24.68);
      pull(k.id, 'shim', i);
    }
    walk(43, 24.68);
    walk(43, 21.45);
  };
  window.tension = () => {
    for (let i = 0; i < 3; i++) {
      const k = w.controls.find((k) => k.kind === 'dial' && k.i === i);
      walk(k.x, 65.68);
      for (let j = 0; w.dials[i] !== w.marks[i] && j < 6; j++) {
        pull(k.id, 'dial', i);
        tick(15);
      }
    }
  };
  window.begin = () => {
    walk(42, 94.9);
    waitFor(() => w.done.A);
    walk(43.33, 91.34);
    walk(43.33, 88);
    walk(42, 84.3);
  };
  window.station = (id, mode) => {
    const o = w.station(id);
    const { x, z, dir } = o;
    walk(x, z + 4.36);
    pull(id, 'set');
    if (w.goal === 'G') {
      walk(x + dir * 2.61, z + 4.36);
      pull(id, 'pull');
      walk(x, z + 4.36);
    }
    if (mode === 'bus') {
      pull(id, 'wind');
      face(x, z, 1);
    } else {
      walk(x, z + 2.77);
      waitFor(() => w.hand.state === 'patrol' && Math.hypot(w.hand.x - x, w.hand.z - z) < 2.1);
      walk(x, z - 2.18);
    }
    waitFor(() => w.done[id]);
    if (mode === 'bus') {
      walk(x, z + 2.44);
      walk(x + dir * 1.15, z + 1.3);
      walk(x + dir * 1.15, z - 1.55);
    }
  };
  window.fork = (id) => {
    const x = w.routeX(id);
    walk(x, 57.65);
    walk(x, 33.2);
    walk(42, 33);
    pull('F', 'hook');
    walk(w.sight.x, w.sight.z);
    face(42, 31.5, 1.62);
    if (l.nearest()?.kind !== 'sight') fail('parallax');
    tap('KeyE');
  };
  window.after = () => {
    waitFor(() => w.done.F);
    walk(w.sight.x, 33.16);
    walk(45, 33.16);
    walk(45, 24.68);
    balance();
  };
  window.ending = () => {
    walk(42, 12.24);
    walk(42, 6, true);
    if (!w.done.G || w.finish !== 'escape') fail('drawer');
  };
}
export default async function ({ run, press, shot, out }) {
  await press('Enter');
  await run(setup);
  try {
    await run(() => {
      begin();
      const o = w.station('B');
      face(o.x, o.z, 1);
    });
    await shot('field');
    await run(() => {
      station('B', 'direct');
      walk(42, 72);
      walk(42, 66.4);
      face(42, 64.3, 1.62);
    });
    await shot('fork');
    await run(() => {
      tension();
      station('D', 'direct');
      fork('D');
      waitFor(() => w.peel > 0.32);
      face(w.hand.x, w.hand.z, 6.6);
    });
    await shot('roof');
    await run(() => {
      after();
      face(38, 16, 1);
    });
    await shot('drawer');
    await run(() => {
      station('L', 'direct');
      ending();
      tick(98);
    });
    await shot('wide');
    await run(() => tick(104));
    await shot('chair');
    await run(() => tick(100));
    await shot('clear');
    const data = await run(() => [
      g.mode,
      g.levelT,
      log,
      g.level.trace.filter((e) => e[1] !== 'tick'),
      g.progress,
    ]);
    console.log(data[0], data[1]);
    fs.writeFileSync(out + '/pilot.json', JSON.stringify(data));
    assert.equal(data[0], 'scaleEnd');
  } catch (e) {
    await shot('failure');
    console.log(await run(() => log));
    throw e;
  }
}
