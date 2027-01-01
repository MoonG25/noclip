import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { Player } from '../../src/player/player.js';
import { createPlan } from '../../src/broadcast/plan.js';
import { Tracker } from '../../src/broadcast/manager.js';
import { timing, ticks } from '../../src/broadcast/link.js';
import { Scale } from '../../src/scale/session.js';
import { Works, config } from '../../src/scale/works.js';

const dt = 1 / 60;
const noop = () => {};

// 두 테이프 모두 내부 60Hz. 20Hz에서는 경고가 3틱 묶음의 첫 틱에 발생하는 경우를 택한다.
// T1은 해당 묶음의 표시 틱, T2는 실제 키를 처음 반영한 물리 틱. GPU·기기 지연은 제외한다.
function boundary(label, run) {
  const death = run(Infinity);
  assert.ok(death > 0 && Number.isFinite(death));
  const rows = [60, 20].map((hz) => {
    const stride = 60 / hz;
    const t1 = stride - 1;
    let t2 = null;
    for (let at = stride; at <= death; at += stride) if (run(at, stride) === null) t2 = at;
    const late = (t2 ?? 0) + stride;
    assert.notEqual(run(late, stride), null);
    return { hz, t1, t2, late, death, marginMs: t2 == null ? null : Math.round((t2 - t1) * 1000 * dt) };
  });
  console.log(label, JSON.stringify(rows));
  return rows;
}

test('04 · 장갑을 보고 옆걸음, 회전 달리기, 벽 쪽과 빈 통로의 입력 경계', () => {
  const plan = createPlan(4);
  const lv = { ...plan, groundAt: () => 0, isWaterAt: () => false, theme: { wallH: 10 } };
  const p = new Player(new PerspectiveCamera());
  const trial = (gap, key) => (at, stride = 1) => {
    const e = new Tracker();
    e.start(plan);
    e.active = true;
    e.pos.set(14, 0, 46);
    p.reset(14, 46 - gap, 0);
    const sounds = [];
    const sound = (id) => sounds.push(id);
    assert.equal(e.touch(p.pos, false, sound), false);
    assert.deepEqual(sounds, ['warning']);
    for (let t = 1; t <= ticks(timing.warning) + 20; t++) {
      if (t >= at) {
        p.keys.add(key);
        if (key === 'KeyW') {
          p.keys.add('ShiftLeft');
          if (t < at + 6 && (t - at) % stride === 0) p.look(stride * Math.PI / 12, 0, 1);
        }
      }
      p.update(dt, t * dt, lv);
      if (e.touch(p.pos, false, sound)) return t;
      if (!e.strike) {
        assert.equal(e.state, '헛손질');
        assert.ok(e.cool > 0);
        assert.equal(e.pos.x, 14);
        return null;
      }
    }
    assert.fail('장갑 공격이 끝나지 않았다');
  };
  const side = boundary('04 0.9m D', trial(0.9, 'KeyD'));
  const turn = boundary('04 0.9m 90°/100ms W+Shift', trial(0.9, 'KeyW'));
  const left = boundary('04 2.4m A', trial(2.4, 'KeyA'));
  const right = boundary('04 2.4m D (장비 벽)', trial(2.4, 'KeyD'));
  assert.ok(right.every((s) => s.t2 === null));
  assert.ok([...side, ...turn, ...left].every((s) => s.marginMs >= 150));
  assert.equal(side[0].death, ticks(timing.warning));
});

// B 레버를 푼 뒤 뒤로 걸어가며 태엽을 감는다. 장치의 E 판정과 실제 가속·감속을 통과한다.
function yardTrial() {
  const p = new Player(new PerspectiveCamera());
  return (at, key, observe) => {
    const w = new Works(1996);
    w.done.A = w.started = true;
    const { x, z } = w.station('B');
    w.hand.zone = { x, z };
    Object.assign(w.hand, { x, z });
    w.bus.depth = 1;
    let prompt;
    const l = Object.assign(Object.create(Scale.prototype), {
      w, grid: w.grid, theme: { wallH: 26 }, until: Infinity,
      game: { player: p, hud: { objective: noop, prompt: (text) => { prompt = text; } } },
    });
    p.reset(x + 0.07, 80.78, Math.PI);
    w.use(w.controls.find((k) => k.id === 'B' && k.kind === 'set'));
    p.keys.add('KeyS');
    function step() {
      const { x, z } = p.pos;
      p.update(dt, w.now * dt, l);
      w.step(p.pos, Math.hypot(x - p.pos.x, z - p.pos.z) / dt);
    }
    while (w.hand.state !== 'fall' && w.now < 100) {
      if (key === 'stop' && w.hand.state === 'aim' && w.hand.age + 1 === at) p.keys.clear();
      step();
      if (key === 'stop' && w.hand.state === 'search') {
        assert.equal(w.hand.id, 0);
        return null;
      }
      if (w.hand.state === 'aim' && !w.hand.age) {
        const wind = l.nearest();
        assert.equal(wind?.kind, 'wind');
        w.use(wind);
        if (observe) {
          l.hints();
          observe.aim = prompt;
        }
      }
    }
    assert.ok(w.pending);
    assert.equal(w.hand.target, 'player');
    assert.equal(w.hand.state, 'fall');
    if (key === 'stop') return w.hand.lock.tick;
    const lock = { ...w.hand.lock };
    if (observe) {
      l.hints();
      observe.lock = prompt;
    }
    p.keys.clear();
    for (let t = 1; t <= config.fall; t++) {
      if (t >= at) p.keys.add(key);
      step();
      if (w.finish) {
        assert.equal(w.finish, 'dead');
        return t;
      }
    }
    assert.deepEqual(w.hand.lock, lock);
    assert.equal(w.hand.state, 'recover');
    return null;
  };
}

test('05 · 태엽 발진 대기 중에도 조준과 확정 경고가 장치 안내보다 우선한다', () => {
  const seen = {};
  assert.ok(yardTrial()(Infinity, 'KeyD', seen) > 0);
  console.log('05 pending', seen);
  assert.match(seen.aim, /조준|멈추/);
  assert.match(seen.lock, /확정/);
  assert.match(seen.lock, /피하|벗어나|비워/);
});

test('05 · 조준 중 발을 멈추면 핀이 취소되지만 관성으로 늦을 수 있다', () => {
  const trial = yardTrial();
  const cancelled = [];
  for (let t = 1; t <= config.aim; t++) if (trial(t, 'stop') === null) cancelled.push(t);
  console.log('05 조준 뒤 S 해제 마지막 성공 틱', cancelled.at(-1));
  assert.equal(cancelled[0], 1);
  assert.ok(cancelled.at(-1) < config.aim);
});

test('05 · 핀 확정 뒤 옆걸음과 뒤로 걷기 재개, 늦은 입력 시 포획', () => {
  const trial = yardTrial();
  for (const key of ['KeyD', 'KeyS']) {
    const rows = boundary('05 B ' + key, (t) => trial(t, key));
    assert.ok(rows.every((s) => s.marginMs >= 500));
    assert.equal(rows[0].death, 66);
  }
});
