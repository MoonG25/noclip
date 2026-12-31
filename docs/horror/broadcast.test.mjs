import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector2, Vector3 } from 'three';
import { createPlan, distance } from '../../src/broadcast/plan.js';
import { Link, delay, ticks, timing } from '../../src/broadcast/link.js';
import { Tracker } from '../../src/broadcast/manager.js';
import { Progress } from '../../src/game/progress.js';
import { Player } from '../../src/player/player.js';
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
test('릴레이와 수신 경계, 중복·실패·재전송', () => {
  for (const [at, success] of [
    [419, false],
    [420, true],
    [719, true],
    [720, false],
  ]) {
    const l = new Link();
    assert.ok(l.press('test'));
    for (let t = 1; t <= 420; t++) {
      assert.equal(l.press('test'), false);
      l.advance();
      assert.equal(l.open, t === 420);
    }
    assert.ok(l.press('A'));
    for (let i = 0; i < at; i++) {
      assert.ok(!l.press('A'));
      l.advance();
    }
    assert.equal(l.press('B'), success);
    assert.equal(l.unlocked, success);
    if (at === 720) {
      assert.ok(l.missed);
      assert.ok(l.press('A'));
    }
    if (success) {
      for (let i = 0; i < 800; i++) l.advance();
      assert.ok(l.unlocked);
      assert.ok(!l.press('A'));
    }
  }
});
test('이전 채널과 과거 자세를 보존하고, 0.25초 미만 노출은 무시', () => {
  const l = new Link();
  l.open = true;
  const events = [];
  for (let i = 0; i < 1800; i++) {
    if (i === 46) l.press('switch');
    const f = l.record({ p: { x: i, yaw: i * 0.2, crouch: i % 2 }, door: i > 49 }, i < 14 || (i >= 30 && i <= 45));
    if (f) events.push(f.tick);
    if (i < 420) assert.equal(l.output, null);
    else {
      const j = i - 420;
      assert.deepEqual(l.output.p, { x: j, yaw: j * 0.2, crouch: j % 2 });
      assert.equal(l.output.camera, +(j >= 46));
      assert.equal(l.output.door, j > 49);
    }
    l.advance();
  }
  assert.deepEqual(events, [44, 45]);
  assert.equal(l.ring.length, 422);
});
test('마지막 촬영점 도착, 수색과 복귀, 근접 경고, 가림막', () => {
  const plan = createPlan(1996),
    e = new Tracker(),
    l = new Link(),
    sound = () => {};
  e.start(plan);
  const target = { x: 12, z: 38.25, crouch: 0 };
  const states = new Set();
  for (let i = 0; i < 1300; i++) {
    const p = i < 25 ? target : { x: plan.X(3.4), z: 31, crouch: 0 };
    const f = l.record({ p }, plan.visible(0, p));
    e.update(i, f, sound);
    if (i < 434) assert.equal(e.state, '대기');
    if (i === 434) assert.equal(e.state, '수신호');
    if (e.state === '확인') assert.ok(distance(e.pos, target) < 0.08);
    states.add(e.state);
    l.advance();
  }
  assert.deepEqual([...states], ['대기', '수신호', '이동', '확인', '수색', '복귀']);
  assert.ok(distance(e.pos, plan.home) < 0.001);
  e.pos.set(plan.X(10.54), 0, 14);
  const p = { x: plan.X(11.49), z: 14 };
  for (let i = 0; i < 120; i++) assert.equal(e.touch(p, false, sound), false);
  p.x = e.pos.x;
  for (let i = 0; i < 120; i++) assert.equal(e.touch(p, true, sound), false);
  for (let i = 1; i <= ticks(timing.warning); i++) assert.equal(e.touch(p, false, sound), i === ticks(timing.warning));
});

function walk(plan, row, stealth = false) {
  const p = Object.create(Player.prototype);
  const world = { grid: plan.grid, colliders: plan.colliders, isWaterAt: () => false };
  p.pos = new Vector3(row[0].x, 0, row[0].z);
  p.vel = new Vector2();
  let t = 0,
    streak = 0,
    peak = 0;
  for (const q of row.slice(1)) {
    let brake = 0;
    while (brake < 22 && t < 5000) {
      if (!brake && distance(p.pos, q) < 0.12) brake++;
      if (brake) brake++;
      p.yaw = Math.atan2(p.pos.x - q.x, p.pos.z - q.z);
      p._walk(1 / 60, world, +!brake, 0, false, !brake);
      if (stealth) {
        streak = plan.visible(0, { x: p.pos.x, z: p.pos.z, crouch: 0 }) ? streak + 1 : 0;
        peak = Math.max(peak, streak);
      }
      t++;
    }
    assert.ok(t < 5000, 'blocked ' + JSON.stringify({ q, pos: p.pos }));
  }
  if (stealth) assert.ok(peak < ticks(timing.expose), 'visible ' + peak);
  return t / 60;
}

test('128개 시드, 실측 보행과 충돌, 가림과 복귀', () => {
  const samples = [[], [], [], []],
    failures = [];
  for (let seed = 1; seed <= 128; seed++) {
    try {
      const p = createPlan(seed),
        { X, stations: s } = p;
      assert.ok(!p.fallback);
      assert.ok(!p.clear(p.spawn, s.switch));
      walk(p, [p.spawn, { x: 11.7, z: 52.2 }, s.test]);
      p.rebuild(true, false, false);
      assert.equal(p.visible(0, { x: 12, z: 38, crouch: 0 }), true);
      assert.equal(p.visible(0, { x: X(9), z: 28.5, crouch: 0 }), false);
      assert.equal(p.visible(0, { x: X(13), z: 15, crouch: 0 }), true);
      assert.equal(p.visible(1, { x: X(13), z: 15, crouch: 0 }), false);
      assert.equal(p.visible(1, { x: X(3.6), z: 31, crouch: 0 }), true);
      walk(p, [s.test, { x: 12, z: 51 }, { x: 12, z: 46 }, s.switch]);
      walk(
        p,
        [
          s.switch,
          { x: 9, z: 46 },
          { x: X(4), z: 46 },
          { x: X(4), z: 41 },
          { x: X(3.06), z: 27.23 },
          { x: X(3.42), z: 24.9 },
          { x: X(4.26), z: 22.48 },
          s.A,
        ],
        true,
      );
      assert.ok(p.path(p.home, s.B).length > 0);
      assert.equal(p.clear(s.A, s.B, 0.32), false);
      for (const [i, row] of p.routes.entries()) {
        const t = walk(p, row, i === 1);
        assert.ok(t < 11.5);
        samples[i].push(t);
        samples[i + 2].push(walk(p, row.slice().reverse()));
      }
      assert.equal(p.path(s.B, s.exit).length, 0);
      p.rebuild(true, false, true);
      walk(p, [s.B, { x: X(10.53), z: 7.49 }, s.exit]);
    } catch (e) {
      failures.push([seed, e.message]);
    }
  }
  console.log(
    'short, long, returns',
    samples.map((a) => [Math.min(...a), Math.max(...a)]),
    'failures',
    failures.length,
  );
  assert.deepEqual(failures.slice(0, 4), []);
});
