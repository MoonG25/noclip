// 실행: node --test docs/horror/classic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Grid, DOOR, OPEN, WALL } from '../../src/world/grid.js';
import { STEADY } from '../../src/world/fixtures.js';
import { Hound } from '../../src/entities/hound.js';
import { Backflow } from '../../src/entities/backflow.js';
import { nextPassage, watchEdge } from '../../src/entities/pursuit.js';
import { nextWaypoint } from '../../src/horror/creatures/navigation.js';
import { Recording, fragments } from '../../src/horror/recording.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { Goal } from '../../src/game/goal.js';

const makeGrid = () => new Grid({ W: 3, H: 3, cell: 4, doorW: 1.4 });

test('하운드는 한 방향으로 이어지는 발자국만 첫 수색에 이용한다', () => {
  const grid = makeGrid();
  const level = {
    cellAt: () => [1, 1],
    lineOfSight: () => true,
    getEdge: (x, y, d) => grid.edge(grid.index(x, y), d),
  };
  const first = { x: 4.5, z: 6 }, last = { x: 6, z: 6 };
  grid.setEdge(4, 1, OPEN);
  assert.equal(nextPassage(level, first, last), undefined);
  grid.setEdge(4, 2, DOOR);
  const hound = Object.create(Hound.prototype);
  hound.searchCenter = [1, 1];
  hound.heading = nextPassage(level, first, last);
  assert.deepEqual(hound._firstSearch([1, 1]), [1, 2]);
  assert.equal(hound._firstSearch([1, 1]), undefined);
  grid.setEdge(4, 3, OPEN);
  assert.equal(nextPassage(level, first, last), undefined);
  grid.setEdge(4, 0, OPEN);
  level.lineOfSight = () => false;
  assert.equal(nextPassage(level, first, last), undefined);
});

test('인형은 책상과 겹치지 않는 경유지를 마지막 목격 지점 쪽으로 잡는다', () => {
  const level = {
    W: 3, H: 3, S: 4,
    hitsCollider: (x, z, r) => Math.abs(x - 6) < 0.6 + r && Math.abs(z - 6) < 0.8 + r,
  };
  const doll = {
    cfg: { kind: 'doll' }, chasing: true, lostT: 0.1,
    pos: { x: 4, z: 6 }, lastSeen: { x: 8, z: 6 },
  };
  const next = nextWaypoint(doll, level, doll.lastSeen, 0.05);
  assert.equal(doll.aisleUsed, true);
  assert.ok(Math.abs(next.z - 6) > 0.8);
  assert.ok(!level.hitsCollider(next.x, next.z, 0.245));
});

test('허물은 여분의 통로가 있을 때만 어두운 가장자리로 우회한다', () => {
  const grid = makeGrid();
  for (const [cell, side] of [[4, 1], [4, 2], [3, 2], [6, 0]]) grid.setEdge(cell, side, OPEN);
  const level = {
    grid, fixtures: { state: { 4: STEADY } }, layout: { exitFace: 0 }, hitsCollider: () => false,
  };
  function approachTwice() {
    const e = { pos: { x: 2, z: 6 }, lurking: true, passable: () => cell => cell !== 4 };
    const approach = z => watchEdge(e, level, { x: 6, z }, 0.25);
    for (const z of [6, 7.3, 6]) assert.equal(approach(z), undefined);
    return approach(7.3);
  }
  assert.equal(approachTwice(), undefined);
  grid.setEdge(4, 0, OPEN);
  assert.deepEqual(approachTwice().path, [7, 6]);
  level.layout.exitFace = 7 * 4;
  assert.equal(approachTwice(), undefined);
  level.layout.exitFace = 0;
  grid.setEdge(3, 2, WALL);
  assert.equal(approachTwice(), undefined);
});

test('역류는 반복된 물길에서 동률인 경로만 유지하고 물을 떠나면 잊는다', () => {
  const grid = makeGrid();
  for (const [cell, side] of [[0, 0], [0, 2], [1, 2], [3, 0]]) grid.setEdge(cell, side, OPEN);
  const e = Object.assign(Object.create(Backflow.prototype), { swim: true, wakeT: 0, wet: () => true });
  e._clearFork();
  for (const cell of [4, 3, 4, 3, 4, 3, 4]) {
    const path = grid.findPath(0, cell, e.wet, []);
    e._steadyFork(0, cell, grid, path);
    e.wakeT += 0.4;
    if (cell === 3) assert.deepEqual(path, [3]);
    else assert.deepEqual(path, e.channelUsed ? [4, 3] : [4, 1]);
  }
  assert.equal(e.channelUsed, true);
  e._clearFork();
  assert.equal(e.fork, null);
  assert.equal(e.channelUsed, false);
});

test('목표와 채널 안내는 회수한 순서와 중복에 관계없이 실제 수량을 따른다', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem() {} } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const exit = { unlocked: false, unlock() { this.unlocked = true; } };
  const goal = new Goal({ theme: LEVELS[0], exit, goalTotal: 3 });
  for (let i = 0; i < 3; i++) {
    assert.equal(goal.objective, '퓨즈 ' + i + '/3');
    goal.collect();
  }
  assert.equal(goal.objective, '비상구로 가라');
  const tape = { game: {}, archive: [], player: { pos: {} }, audio: { cue() {} } };
  for (const i of [2, 0, 2, 3, 1]) {
    tape.game.levelIndex = i;
    const text = Recording.prototype.readTape.call(tape);
    assert.ok(text.includes('원본 회수 ' + new Set(tape.archive).size + '/4'));
    assert.ok(text.endsWith(fragments[i]));
  }
  assert.deepEqual(tape.archive, [2, 0, 3, 1]);
});
