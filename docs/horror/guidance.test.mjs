import test from 'node:test';
import assert from 'node:assert/strict';
import { bearing, clearStep, guide, routeTo } from '../../src/game/guidance.js';
import { Grid } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { createPlan } from '../../src/broadcast/plan.js';
import { Hud } from '../../src/ui/hud.js';

function room(wrap = false) {
  const grid = new Grid({ W: 4, H: 4, cell: 4, doorW: 1.2, wrap });
  return { grid, colliders: new ColliderGrid(grid) };
}

test('V · 회전과 이동에 따라 방향을 갱신하고 새 경고나 만료 뒤에는 덮어쓰지 않는다', () => {
  const p = { pos: { x: 3, z: 6 }, yaw: 0, flashlight: {} };
  const hint = guide(room(), p, [{ x: 3, z: 2 }], '출구');
  const noop = () => {};
  const hud = Object.assign(Object.create(Hud.prototype), {
    messageEl: { style: {} }, _time: noop, _battery: noop, _stamina: noop, _signal: noop, _meter: noop,
  });
  hud.message(hint.read, 2);
  assert.match(hud.messageEl.textContent, /↑ 앞.*4m/);
  p.yaw = Math.PI / 2;
  p.pos.z = 5;
  hud.update(.1, p, 0, 0);
  assert.match(hud.messageEl.textContent, /→ 오른쪽.*3m/);
  hud.message('위험');
  hud.update(.1, p, 0, 0);
  assert.equal(hud.messageEl.textContent, '위험');
  hud.message(hint.read, .1);
  hud.update(.2, p, 0, 0);
  assert.equal(hud.follow, null);
});

test('00·01·03 · 막힌 직선 대신 가구와 문틀을 돌고, 닿지 않는 목표는 건너뛴다', () => {
  const lv = room();
  const p = { pos: { x: 2, z: 4 }, yaw: 0 };
  lv.colliders.addBox(4, 4, .2, 8, true);
  const goal = { x: 6, z: 4 };
  const h = guide(lv, p, [goal], '열쇠');
  assert.equal(clearStep(lv, p.pos, goal), false);
  assert.ok(clearStep(lv, p.pos, h.at));
  assert.ok(h.at.z > 7);
  p.pos = h.at;
  h.read();
  assert.ok(clearStep(lv, p.pos, h.at));
  lv.colliders.addBox(4, 12, .2, 8);
  assert.equal(routeTo(lv, p.pos, [goal]), null);
  const fallback = { x: 2, z: 14 };
  assert.equal(routeTo(lv, p.pos, [goal, fallback]).goal, fallback);
});

test('02 · 순환 경계에서는 가까운 쪽을 고르며 막힌 경우 기둥을 우회한다', () => {
  const lv = room(true);
  const p = { pos: { x: .9, z: 8 }, yaw: 0 };
  const goal = { x: 14, z: 8, kind: 'light' };
  assert.equal(bearing(lv.grid, p, goal), '← 왼쪽');
  assert.equal(guide(lv, p, [goal], '빛').at, goal);
  lv.colliders.addBox(15.9, 8, .4, 3);
  const h = guide(lv, p, [goal], '빛');
  assert.notEqual(h.at, goal);
  assert.ok(clearStep(lv, p.pos, h.at));
});

test('V · 달리다 다른 통로로 꺾어도 같은 목적지까지 새 모퉁이를 찾는다', () => {
  const lv = room();
  lv.colliders.addBox(7, 6, 6, .2);
  const p = { pos: { x: 5, z: 3 }, yaw: 0 };
  const goal = { x: 9, z: 3 };
  const h = guide(lv, p, [goal], '출구');
  assert.equal(h.at, goal);
  p.pos = { x: 5, z: 8 };
  assert.equal(clearStep(lv, p.pos, goal), false);
  assert.match(h.read(), /통로/);
  assert.equal(h.goal, goal);
  assert.ok(clearStep(lv, p.pos, h.at));
});

test('04 · 장갑용 길찾기 그래프를 바꾸지 않고 플레이어가 지날 수 있는 모퉁이를 고른다', () => {
  for (const seed of [1996, 4, 35]) {
    const plan = createPlan(seed), p = { pos: plan.spawn, yaw: 0 };
    const h = guide(plan, p, [plan.finish], '비상구');
    assert.ok(clearStep(plan, p.pos, h.at));
    assert.notEqual(h.at, plan.finish);
    assert.equal(plan.graph, undefined);
  }
});
