// Keyboard-only regression routes for the story, followed by the chase tape.
import assert from 'node:assert/strict';
import chase from './chase-qa.mjs';
export default async function ({ run, press, shot, out, page }) {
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
  await chase({ run, press, shot, out, page });
}
