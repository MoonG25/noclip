import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { Player } from '../../src/player/player.js';
import { createPlan } from '../../src/broadcast/plan.js';
import { course } from './chase-path.mjs';
import { Link } from '../../src/broadcast/link.js';
import { Tracker } from '../../src/broadcast/manager.js';

function play(plan, lane, hz, tracker) {
  const p = new Player(new PerspectiveCamera()),
    lv = {
      grid: plan.grid,
      colliders: plan.colliders,
      groundAt: () => 0,
      isWaterAt: () => false,
      theme: { wallH: 11 },
    };
  p.reset(12, 58.9, 0);
  const l = new Link(),
    e = new Tracker();
  e.start(plan);
  l.record({ p: plan.spawn }, plan.visible(l.camera, plan.spawn));
  const nodes = course(plan, lane);
  let i = 0,
    fast = true,
    acc = 0;
  const trace = [];
  const sound = (id) => {
    if (id === 'warning' || id === 'miss') trace.push([l.now, id]);
  };
  while (l.now < 6000 && !plan.escaped(p.pos)) {
    acc += 60 / hz;
    while (acc >= 1 && !plan.escaped(p.pos)) {
      acc--;
      const [x, z] = nodes[i];
      p.yaw = Math.atan2(p.pos.x - x, p.pos.z - z);
      if (p.stamina < 0.08) fast = false;
      if (p.stamina > 0.77) fast = true;
      p.keys.add('KeyW');
      if (fast) p.keys.add('ShiftLeft');
      else p.keys.delete('ShiftLeft');
      l.advance();
      p.update(1 / 60, l.now / 60, lv);
      if (Math.hypot(p.pos.x - x, p.pos.z - z) < 0.45) i++;
      if (tracker) {
        const pose = { x: p.pos.x, z: p.pos.z, crouch: p.crouch };
        const cam = plan.channel(pose, l.camera);
        if (cam >= 0) l.camera = cam;
        e.update(l.now, l.record({ p: pose }, cam >= 0), sound);
        if (e.touch(p.pos, false, sound)) return { caught: l.now, trace };
      }
    }
  }
  assert.ok(plan.escaped(p.pos), JSON.stringify([p.pos, lane, i]));
  return { end: l.now, trace };
}
test('128개 시드 양방향 배치의 도주로를 실제 Player와 충돌체로 검사', () => {
  for (let seed = 1; seed <= 128; seed++) {
    const plan = createPlan(seed);
    assert.ok(plan.visible(2, { ...plan.spawn, crouch: 0 }));
    for (const lane of [0, 7]) play(plan, lane, 60, false);
  }
});
test('30·60·120Hz 입력 재생에서 포획, 경고와 탈출 틱이 같다', () => {
  const plan = createPlan(1996);
  for (const lane of [0, 1]) {
    const base = play(plan, lane, 60, true);
    assert.ok(base.trace.length >= 1);
    assert.ok(lane ? base.caught : base.end);
    for (const hz of [30, 120]) assert.deepEqual(play(plan, lane, hz, true), base);
  }
});
