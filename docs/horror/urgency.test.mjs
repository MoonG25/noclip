import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { Player } from '../../src/player/player.js';
import { createPlan } from '../../src/broadcast/plan.js';
import { Tracker } from '../../src/broadcast/manager.js';
import { timing, ticks } from '../../src/broadcast/link.js';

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
