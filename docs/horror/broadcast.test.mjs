import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlan, distance } from '../../src/broadcast/plan.js';
import { Link, delay, ticks, timing } from '../../src/broadcast/link.js';
import { forecast, Tracker } from '../../src/broadcast/manager.js';
import { Progress } from '../../src/game/progress.js';
import { LEVELS, TAPES } from '../../src/data/levels/index.js';

test('본편 4편과 독립 테이프', () => {
  assert.equal(LEVELS.length, 4);
  assert.deepEqual(TAPES.slice(0, 4), LEVELS);
  assert.equal(TAPES[4].after, 3);
  for (const unlocked of [0, 2, 3]) {
    const progress = new Progress();
    progress.unlocked = unlocked;
    progress.best[2] = 129;
    progress.recordClear(4, 60, LEVELS.length);
    assert.equal(progress.unlocked, unlocked);
    assert.deepEqual(progress.best, { 2: 129, 4: 60 });
  }
});
test('420틱 전에 단서 없음, 채널 전환과 소리·자세를 같은 틱으로 복원', () => {
  assert.equal(delay, 420);
  const l = new Link();
  for (let t = 0; t < 1700; t++) {
    l.camera = t % 5;
    const f = l.record({ p: { x: t, crouch: t % 2 }, sound: t % 7 ? 'shoe' : null }, t % 100 < 60);
    if (t < 420) {
      assert.equal(l.output, null);
      assert.equal(f, undefined);
    } else {
      const old = t - 420;
      assert.deepEqual(
        [l.output.tick, l.output.camera, l.output.p.x, l.output.p.crouch, l.output.sound],
        [old, old % 5, old, old % 2, old % 7 ? 'shoe' : null],
      );
      assert.equal(!!f, old % 100 >= 14 && old % 100 < 60);
    }
    l.advance();
  }
});
test('실시간 좌표를 과거 단서로 오인하지 않으며 잘못 짚은 후 수색하고 복귀한다', () => {
  const a = new Tracker(),
    plan = createPlan(1996);
  a.start(plan);
  const none = () => {};
  a.update(420, { tick: 420, seen: true, p: plan.spawn }, none);
  assert.equal(a.active, false);
  const states = new Set();
  for (let i = 420; i < 2100; i++) {
    const last = a.pos.clone();
    a.update(
      i,
      i <= 469 ? { tick: i - 420, seen: true, p: { x: 12, z: 39 - (i - 420) * 0.07 } } : null,
      none,
    );
    states.add(a.state);
    assert.ok(distance(a.pos, last) <= 6.301 / 60);
    assert.ok(!plan.colliders.hits(a.pos.x, a.pos.z, 0.25));
    if (i === 469) assert.ok(a.target.z < 30);
  }
  for (const s of ['수신호', '추격', '확인', '수색', '복귀', '대기']) assert.ok(states.has(s), s);
  assert.ok(distance(a.pos, plan.home) < 0.02);
});
test('방송국의 유도선과 예측점은 벽을 피하고 반납실 너머에서만 탈출한다', () => {
  for (const seed of [1996, 4]) {
    const plan = createPlan(seed);
    for (let i = 1; i < plan.spine.length; i++)
      assert.ok(plan.clear(plan.spine[i - 1], plan.spine[i], 0.32));
    assert.equal(plan.escaped({ x: 68, z: 38 }), false);
    assert.equal(plan.escaped({ x: 68, z: 51 }), false);
    assert.equal(plan.escaped(plan.finish), true);
    const news = forecast(plan, { x: 62, z: 12 }, { x: 0, z: 2.6 });
    assert.deepEqual(news, { x: 47, z: 16 });
    const hall = { x: 63, z: 38 };
    const turn = forecast(plan, hall, { x: 4, z: 0 }, true);
    assert.ok(turn.x < 66 && turn.z > 46 && turn.z < 53);
    assert.ok(plan.path(hall, turn).length > 1);
  }
});

test('짧은 화면 전환 후 첫 장면만으로 과거 위치에 돌아가지 않는다', () => {
  const e = new Tracker();
  e.start(createPlan(1996));
  const frame = (i) => ({ tick: i, seen: true, p: { x: 28 + i / 12, z: 3 } });
  for (let i = 0; i <= 45; i++) e.observe(i + delay, frame(i), () => {});
  const target = e.target;
  assert.ok(target.x > 55);
  e.observe(80 + delay, frame(80), () => {});
  assert.deepEqual(e.target, target);
  assert.equal(e.pending, null);
});

test('측면 회피, 엄폐, 흰 장갑의 최소 경고 시간과 헛손질', () => {
  const plan = createPlan(4);
  for (const dodge of [false, true]) {
    const a = new Tracker();
    a.start(plan);
    a.active = true;
    a.pos.set(14, 0, 46);
    for (let i = 0; i < ticks(timing.warning); i++) assert.ok(!a.touch({ x: 14, z: 45.1 }, false, () => {}));
    if (!dodge) {
      assert.ok(a.touch({ x: 14, z: 45.1 }, false, () => {}));
      continue;
    }
    for (let i = 0; i < 26; i++) assert.ok(!a.touch({ x: 15.3, z: 45.1 }, false, () => {}));
    assert.equal(a.state, '헛손질');
    assert.equal(a.pos.x, 14);
  }
  const a = new Tracker();
  a.start(plan);
  a.active = true;
  a.pos.set(45, 0, plan.seam - 0.6);
  for (let i = 0; i < 90; i++) assert.ok(!a.touch({ x: 45, z: plan.seam + 0.6 }, false, () => {}));
  assert.equal(a.contact, 0);
});
