import test from 'node:test';
import assert from 'node:assert/strict';
import { Grid, OPEN, WALL, DOOR } from '../../src/world/grid.js';
import { Blueprint } from '../../src/house/map.js';
import { Plan } from '../../src/broadcast/plan.js';
import { acousticPath, houseSurface, studioSurface, spatial } from '../../src/audio/spatial.js';

const p = (x, z, y = .05) => ({ x, y, z });
const grid = () => new Grid({ W: 5, H: 4, cell: 5, doorW: 2, wrap: true });

test('대응 좌표와 거리, 열린 통로·문·벽의 감쇠를 구분하고 AI 탐색 버퍼는 건드리지 않는다', () => {
  const g = grid(), lv = {grid:g};
  const ear = p(2.5, 2.5, 1.6), src = p(22.5, 2.5);
  const test = edge => {
    g.setEdge(0, 1, edge);
    return acousticPath(lv, ear, src);
  };
  const open = test(OPEN), door = test(DOOR), wall = test(WALL);
  assert.equal(open.x, -2.5);
  assert.equal(src.x, 22.5);
  assert.equal(open.distance, Math.hypot(5, 1.55));
  assert.deepEqual([open.kind, door.kind, wall.kind], ['open', 'door', 'wall']);
  for (const key of ['gain', 'hz']) assert.ok(open[key] > door[key] && door[key] > wall[key]);
  assert.equal(g._count, 0);
  assert.ok(acousticPath(null, ear, p(4.5, 2.5)).hz > acousticPath(null, ear, p(22.5, 2.5)).hz);
});

test('벽 모서리 옆으로 우회가 가능할 때 직접음의 위치와 크기를 유지하고 반사음을 보강한다', () => {
  const g = grid(), lv = {grid:g};
  const ear = p(2.5, 4.55, 1.6), src = p(7.5, 4.55);
  const blocked = acousticPath(lv, ear, src);
  for (const [cell, d] of [[0,2],[1,2],[5,0]]) g.setEdge(cell,d,OPEN);
  const corner = acousticPath(lv, ear, src);
  assert.equal(corner.kind, 'wall');
  assert.equal(corner.gain, blocked.gain);
  assert.equal(corner.z, src.z);
  assert.ok(corner.send > blocked.send);
});

test('옆집 양면 유리창, 같은 층, 천장, 계단, 지지면을 구별한다', () => {
  const lv = { map:new Blueprint(317) };
  const glass = acousticPath(lv, p(12, 37, 1.42), p(17, 37));
  const room = acousticPath(lv, p(12, 37, 1.42), p(12, 42));
  const upstairs = acousticPath(lv, p(10, 21, 1.42), p(10, 21, 3.1));
  const stairs = acousticPath(lv, p(14.7, 27, 1.42), p(14.7, 22, 2.1));
  assert.deepEqual([glass.kind, room.kind, upstairs.kind, stairs.kind], ['glass', 'open', 'floor', 'open']);
  assert.ok(upstairs.hz < glass.hz && glass.hz < room.hz);
  assert.deepEqual([p(12,37), p(5.1,36), p(14,18), {f:2}].map(houseSurface), ['rug','tile','wood','stairs']);
});

test('방송국 관찰창, 열린 문, 커튼과 방별 반사량을 나누며 경로 그래프는 생성하지 않는다', () => {
  const lv = { plan:new Plan(317) };
  const route = (x,z,a,b) => acousticPath(lv,p(x,z,1.4),p(a,b));
  assert.equal(route(10,44,10,39).kind, 'glass');
  assert.equal(route(12,44,12,39).kind, 'open');
  assert.equal(route(32,17,40,17).kind, 'curtain');
  assert.ok(route(12,44,12,39).send > route(12,39,12,44).send);
  assert.deepEqual([p(12,35),p(12,45),p(30,3)].map(studioSurface), ['studio','booth','hall']);
  assert.equal(lv.plan.graph, undefined);
});

test('고정 발의 변위 방지, 래핑 경계 재배치, 호흡의 추적, 문턱 보간, 노드 해제', () => {
  const nodes = [];
  const param = () => ({
    value: 0,
    setValueAtTime(v) { this.value = v; this.snap = true; },
    setTargetAtTime(v, t, tc) { this.value = v; this.snap = false; this.tc = tc; },
  });
  function node() {
    const n = { gain:param(), frequency:param(), Q:param(), positionX:param(), positionY:param(), positionZ:param(),
      connect(to) { return to; }, disconnect() { this.disconnected = true; } };
    nodes.push(n);
    return n;
  }
  const ctx = { createGain:node, createPanner:node, createBiquadFilter:node, currentTime:0, sampleRate:48000 };
  const g = grid(), ear = p(2.5,2.5,1.42), src = p(22.5,2.5);
  g.setEdge(0,1,DOOR);
  const handle = spatial({ctx, level:{grid:g}, ear, direct:{}, reverb:{}}, src);
  const [filter, pan] = nodes;
  assert.equal(pan.panningModel, 'HRTF');
  assert.equal(pan.positionX.value, -2.5);
  src.x += .5;
  ctx.currentTime = .1;
  handle.update();
  assert.equal(pan.positionX.value, -2.5);
  ear.z = 4.9;
  handle.update();
  assert.equal(filter.frequency.value, 890);
  assert.ok(filter.frequency.tc > 0);
  ear.x = 24.8;
  handle.update();
  assert.equal(pan.positionX.value, 22.5);
  assert.equal(pan.positionX.snap, true);
  handle.move(src);
  assert.equal(pan.positionX.value, 23);
  assert.equal(pan.positionX.snap, false);
  handle.dispose();
  assert.ok(nodes.every(n => n.disconnected));
});
