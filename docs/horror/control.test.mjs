import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlan } from '../../src/broadcast/plan.js';
import { makeScore, Phase, beat } from '../../src/broadcast/score.js';
import { Link, delay } from '../../src/broadcast/link.js';

test('128개 시드에서 24개 접점, 출석 4회, 역상과 접합을 실제 조작으로 해결', () => {
  for (let seed = 1; seed <= 128; seed++) {
    const p = createPlan(seed);
    const { patch: a, cards, edit: e } = makeScore(seed, p.X);
    assert.ok(!a.trace());
    for (let j = 0; j < 24; j++) {
      for (let n = 0; n < 3 && a.tiles[j] !== a.solution[j]; n++) a.key(-1);
      a.key(1);
    }
    assert.ok(a.trace());
    for (const c of cards) {
      for (let k = 0; k < 5; k++) {
        const i = c.reverse ? 4 - k : k;
        const [x, y] = c.pairs[i];
        const all = [x, y, ...(c.extra?.[i] || [])];
        const v = [1, 2, 3].find((n) => all.filter((a) => a === n).length === (c.extra ? 2 : 0));
        assert.equal(v, c.code[k]);
        c.input.push(v);
      }
    }
    const f = new Phase(cards);
    assert.ok(f.noise.some(Boolean));
    for (let j = 0; j < 20; j++) {
      if (f.noise[j]) f.key(-1);
      f.key(1);
    }
    assert.ok(!f.noise.some(Boolean));
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 14 && e.tracks[i].some((x, j) => x !== (e.master[j] === i)); k++) e.key(1);
      e.key(2);
    }
    assert.ok(e.check());
  }
});
test('회선 전환 시 중앙 표식 사이의 교차 노출 및 소품 통로의 가림 128개 시드', () => {
  for (let seed = 1; seed <= 128; seed++) {
    const p = createPlan(seed),
      { cards } = makeScore(seed, p.X);
    p.rebuild(true, true, false);
    for (let i = 0; i < 2; i++) {
      let from = i ? { x: 12, z: 42 } : { x: p.X(4), z: 42 };
      for (const c of cards) {
        const q = c.places[i];
        assert.ok(p.clear(from, q, 0.31));
        for (let step = 0; step <= 60; step++) {
          const t = step / 60;
          assert.equal(
            p.visible(i, { x: from.x + (q.x - from.x) * t, z: from.z + (q.z - from.z) * t, crouch: 0 }, 0),
            false,
            'seed ' + seed + ' ' + i + ' ' + q.z,
          );
        }
        from = q;
      }
    }
  }
});
test('420틱 전 수신호를 읽고 녹음 실수를 다시 대기하지 않고 수정', () => {
  const l = new Link(),
    t = makeScore(35, (x) => x).talk;
  t.start(l.now);
  const arrivals = [];
  for (let i = 0; i < delay * 4; i++) {
    l.advance();
    const k = t.index;
    if (i % beat === 10 && k !== 11) t.hit((t.required(k) + (k === 0 ? 1 : 0)) % 4);
    l.record({ desk: { punch: t.frame() } }, false);
    t.tick(l);
    if (k === 5 && t.returns[k] != null) arrivals.push(i);
  }
  assert.equal(arrivals[0], delay + 10);
  assert.equal(t.returns[5], t.tape[0]);
  assert.ok(t.repair && !t.done);
  for (let n = 0; n < 20 && !t.done; n++) t.hit(t.required(t.index));
  assert.ok(t.done);
  assert.equal(l.now, 4 * delay);
});
