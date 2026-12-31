// Browser pilot. Send events via the normal game input. No puzzle state writes.
export function pilot() {
  const n = window.__noclip,
    g = n.game;
  const desk = () => n.level.desk;
  const requireMode = (m) => {
    if (desk().mode !== m || g.mode !== 'air')
      throw Error(
        JSON.stringify([m, desk().mode, g.mode, n.player.pos, desk().count, n.level.nearest(), n.level.link.now]),
      );
  };
  const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
  // Solve from visible pipe shapes by matching the edges left to right.
  function wire(tiles, a = []) {
    const i = a.length;
    if (i === 24) return a;
    const N = i < 6 ? false : !!(a[i - 6] & 4),
      W = i % 6 ? !!(a[i - 1] & 2) : i === 0 || i === 18;
    let m = tiles[i];
    for (let j = 0; j < 4; j++, m = ((m << 1) & 15) | (m >> 3)) {
      if (
        !!(m & 1) !== N ||
        !!(m & 8) !== W ||
        (i >= 18 && m & 4) ||
        (i % 6 === 5 && !!(m & 2) !== (i === 5 || i === 23))
      )
        continue;
      const b = wire(tiles, [...a, m]);
      if (b) return b;
    }
  }
  function align(e, used = 0, a = []) {
    if (a.length === 4) return a;
    const i = a.length;
    for (let s = -7; s < 7; s++) {
      const m = e.tracks[i].reduce((sum, on, j) => sum | (Number(on) << ((j + s + 14) % 14)), 0);
      if (used & m || e.guides[i].some((j) => !(m & (1 << j)))) continue;
      const b = align(e, used | m, [...a, s]);
      if (b) return b;
    }
  }
  window.panel = () => {
    go(16, 45);
    look(16, 43.7, 1.53);
    send();
    requireMode('patch');
  };
  window.patchKeys = () => {
    const p = desk().patch;
    const solution = wire(p.tiles);
    const todo = [];
    for (let i = 0; i < 24; i++) {
      let m = p.tiles[i];
      while (m !== solution[i]) {
        todo.push('KeyE');
        m = ((m << 1) & 15) | (m >> 3);
      }
      if (i !== 23) todo.push('KeyD');
    }
    return todo;
  };
  window.spliceKeys = () =>
    align(desk().edit).flatMap((shift, i) => [
      ...(i ? ['KeyS'] : []),
      ...Array(Math.abs(shift)).fill(shift > 0 ? 'KeyD' : 'KeyA'),
    ]);
  window.playKeys = (list, sec) =>
    list.forEach((k) => {
      step(sec);
      key(k);
    });
  window.patch = (sec = 0.38) => {
    requireMode('patch');
    playKeys(patchKeys(), sec);
    requireMode('talk');
    send();
  };
  window.reply = (mistakes = false) => {
    const t = desk().talk;
    const i = t.index;
    const a = i < 5 ? t.script[i] : (t.returns[i] ?? t.tape[i - 5]);
    key(keys[(a + [0, 2, 1, 3][Math.floor(i / 5)] + (mistakes && [2, 11, 16].includes(i) ? 1 : 0)) % 4]);
  };
  window.talk = (learn = false) => {
    const d = desk(),
      t = d.talk;
    while (t.live) {
      step(0.6);
      reply(learn);
      step(0.8);
    }
    for (let i = 0; i < 26 && !d.armed; i++) {
      step(learn ? 1.1 : 0.25);
      if (!t.done) reply();
      step();
    }
    if (!d.armed) throw Error('talkback');
    requireMode('');
  };
  window.enterLane = (lane = 0) => {
    const { X } = n.level.plan;
    go(12, 46);
    if (lane) {
      go(12, 43);
      send();
    } else {
      go(X(4), 46);
      go(X(4), 41);
    }
  };
  window.onMark = (lane = 0) => {
    const card = desk().card,
      q = card.places[lane];
    go(q.x, q.z);
    look(q.x, q.z - 3, 0.3);
    if (card.crouch) {
      n.player.keys.add('KeyC');
      step(0.21);
    }
    send();
    n.player.keys.delete('KeyC');
    requireMode('slate');
  };
  window.readCard = (sec = 0.81, learn = false) => {
    const c = desk().card;
    const numbers = (c.reverse ? [...c.pairs].reverse() : c.pairs).map((pair, k) =>
      c.extra
        ? [...pair, ...c.extra[4 - k]].find((n, i, a) => a.indexOf(n) !== i)
        : [1, 2, 3].find((x) => !pair.includes(x)),
    );
    if (learn) playKeys([keys[4 - ((numbers[0] % 3) + 1)]], sec);
    playKeys(
      numbers.map((v) => keys[4 - v]),
      sec,
    );
    requireMode('');
  };
  window.editTape = (lane = 0) => {
    const { X, stations } = n.level.plan;
    if (!lane) go(X(4.26), 22.48);
    go(stations.A.x, 22.43);
    look(stations.A.x, 24.3, 1.21);
    send();
    requireMode('phase');
  };
  window.cancelNoise = (sec = 0.38) => {
    const d = desk();
    for (let i = 0; i < 20 && d.mode === 'phase'; i++) {
      if (d.phase.noise[i]) playKeys(['KeyE'], sec);
      if (d.mode === 'phase') playKeys(['KeyD'], sec);
    }
    requireMode('edit');
  };
  window.splice = (sec = 0.63) => {
    playKeys(spliceKeys(), sec);
    step();
    requireMode('');
    if (!desk().ready) throw Error('tape');
  };
  window.sideRun = (learn = false) => {
    panel();
    patch(learn ? 1.12 : 0.38);
    talk(learn);
    enterLane();
    for (let i = 0; i < 4; i++) {
      onMark();
      readCard(learn ? 1.8 : 0.81, learn);
    }
    editTape();
    cancelNoise(learn ? 1.12 : 0.38);
    splice(learn ? 1.25 : 0.63);
  };
}

export function setup() {
  const n = __noclip,
    g = n.game,
    p = n.player;
  g._frame = () => {}; // 동일한 update/render를 정해진 틱만큼 진행한다.
  window.step = (seconds = 1 / 60) => {
    for (let i = 0; i < Math.round(60 * seconds); i++) {
      g.time += 1 / 60;
      n.update(1 / 60);
    }
  };
  window.look = (x, z, y = 1.51) => {
    p.yaw = Math.atan2(p.pos.x - x, p.pos.z - z);
    p.pitch = Math.atan2(y - 1.62, Math.hypot(p.pos.x - x, p.pos.z - z));
    step();
  };
  window.key = (code) => {
    for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true }));
  };
  window.go = (x, z) => {
    const t = g.levelT;
    let i = 0;
    while (Math.hypot(x - p.pos.x, z - p.pos.z) > 0.122 && i++ < 1200 && g.mode === 'air') {
      p.yaw = Math.atan2(p.pos.x - x, p.pos.z - z);
      p.keys.add('KeyW');
      step();
    }
    p.keys.delete('KeyW');
    step(0.36);
    if (i >= 1200) throw Error('blocked ' + JSON.stringify([x, z, p.pos, g.mode, g.levelT]));
    return g.levelT - t;
  };
  window.send = () => key('KeyE');
  window.start = (seed) => {
    n.startGame(4, seed);
    step(3.7);
  };
  window.door = () => {
    go(11.7, 52.2);
    go(10.22, 51.33);
    send();
    step(7.05);
    go(12, 50.9);
    go(12, 46);
  };
  g.settings.quality = 2;
  g.settings.captions = 1;
  g.settings.volume = 0;
  g.settings.comfort = 1;
  g.settings.reduceFlash = 1;
  const style = document.createElement('style');
  style.textContent = '#titlecard{display:none!important}';
  document.head.append(style);
  window.cross = (id, back = false) => {
    const a = n.level.plan.routes[id].slice();
    if (back) a.reverse();
    const t = g.levelT;
    for (const q of a.slice(1)) go(q.x, q.z);
    look(a.at(-1).x, back ? 24.3 : 6.5, 1.32);
    return g.levelT - t;
  };
}
