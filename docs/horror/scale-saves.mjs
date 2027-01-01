import assert from 'node:assert/strict';
export default async function ({ press, run, boot, page, shot }) {
  for (const [progress, recovered] of [
    [{ unlocked: 0 }, 0],
    [{ unlocked: 1, clears: { 1: 2 } }, 1],
    [{ unlocked: 3, best: { 3: 199 }, clears: { 3: 1 }, seen: { 4: true } }, 2],
    [{ unlocked: 3, clears: { 3: 1, 4: 1 }, seen: { 4: true }, other: [3] }, 3],
    [{ unlocked: 3, clears: { 3: 2, 4: 1, 5: 2 }, best: { 5: 192 } }, 4],
    [{ unlocked: 3, clears: { 3: 2, 4: 1, 5: 2 }, best: {5: 152}, houseV1: {best: 24, clears: 3, seen: true} }, 4],
  ]) {
    const profile = {
      'noclip.progress': JSON.stringify(progress),
      'noclip.recovery': JSON.stringify([0, 1, 2, 3].slice(0, recovered)),
      'noclip.sens': '1.7',
      'noclip.settings': JSON.stringify({ sens: 1.4, volume: 0.7, custom: 21 }),
    };
    await run((profile) => {
      localStorage.clear();
      Object.entries(profile).forEach(([k, v]) => localStorage.setItem(k, v));
    }, profile);
    await page.goto('http://127.0.0.1:8871/?level=5');
    await page.waitForFunction(() => window.__booted, null, { polling: 100 });
    assert.equal(await run(() => document.querySelector('#btn-start.focus em')?.textContent), 'LEVEL 5');
    await press('ArrowDown');
    await press('Enter');
    const s = await run(() =>
      [...document.querySelectorAll('.tape')].map((o) => o.classList.contains('locked')),
    );
    if (progress.best?.[5]) {
      const hover = await run(()=>document.querySelector('[data-index="5"] .hover').textContent);
      assert.match(hover,/이전 테이프 · 축척 1:50/);
      assert.ok(hover.includes(progress.houseV1?'옆집 사람':'탈출 기록 없음'));
    }
    assert.equal(s.length, 7);
    assert.equal(s[4], !progress.clears?.[3]);
    assert.equal(s[5], !progress.clears?.[4]);
    assert.equal(s[6], recovered !== 4);
    for (let i = progress.unlocked; i < 5; i++) await press('ArrowRight');
    await press('Enter');
    assert.equal(
      await run(() => !document.querySelector('#dlg-tape').closest('.hidden')),
      !!progress.clears?.[4],
    );
    assert.deepEqual(await run(() => ({ ...localStorage })), profile);
    console.log('menu', s, 'unchanged', await run(() => guard));
  }
  await boot();
  const times = await run(() => {
    const results = [];
    for (const hz of [30, 60, 120]) {
      n.startGame(5, 1996);
      key('KeyW', true);
      for (let i = 0; i < hz * 5; i++) {
        if (i === hz) key('KeyW', false);
        g.update(1 / hz);
      }
      results.push([g.level.now, g.entity.state, g.level.trace.filter((t) => t[1] !== 'tick')]);
      n.toTitle();
    }
    return results;
  });
  assert.deepEqual(times[0], times[1]);
  assert.deepEqual(times[1], times[2]);
  console.log('30/60/120', times[0]);
}
