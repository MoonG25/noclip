import test from 'node:test';
import assert from 'node:assert/strict';
import { Recording } from '../../src/horror/recording.js';
import { Goal } from '../../src/game/goal.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { byId } from '../../src/horror/director/events.js';

function scanScene(levelIndex) {
  const cues = [], sounds = [], messages = [];
  const level = { wrap: LEVELS[levelIndex].wrap, exit: { unlocked: levelIndex === 2 } };
  const state = Object.assign(Object.create(Recording.prototype), {
    game: { levelIndex, level, sim: { noise: .17 } },
    player: { pos: { x: 1, z: 2 } },
    entity: { hear: (...args) => sounds.push(args) },
    hud: { message: (...args) => messages.push(args) },
    audio: { cue: (...args) => cues.push(args) },
    guidance: () => ({ read: () => '왼쪽', at: { x: 4, z: 5 } }),
    pickup() {},
    time: 10, scanAt: 0,
  });
  return { state, level, cues, sounds, messages };
}

test('00·01·03 V는 내 옷깃과 모퉁이 바람을 따로 보내고 내 위치에서만 한 번 들킨다', () => {
  for (const i of [0, 1, 3]) {
    const { state, level, cues, sounds, messages } = scanScene(i);
    state.scan();
    assert.deepEqual(cues, [['rewind', 1, 2, .57], ['guide', 4, 5]]);
    assert.deepEqual(sounds, [[1, 2, 11, level]]);
    assert.equal(state.game.sim.noise, .61);
    assert.equal(state.scanAt, 16);
    state.time = 15.99;
    state.scan();
    assert.equal(cues.length, 2);
    assert.equal(messages.length, 1);
    assert.equal(sounds.length, 1);
    level.exit.unlocked = true;
    state.time = 16;
    state.game.sim.noise = .9;
    state.scan();
    assert.deepEqual(cues.slice(2), cues.slice(0, 2));
    assert.equal(state.game.sim.noise, .9);
    assert.equal(sounds.length, 2);
  }
});

test('02 V는 길 안내만 갱신하며 기존 소음과 출구 바람을 그대로 둔다', () => {
  const { state, cues, sounds, messages } = scanScene(2);
  state.scan();
  assert.equal(state.scanAt, 15);
  assert.equal(state.game.sim.noise, .17);
  assert.equal(messages[0][0](), '왼쪽');
  assert.deepEqual(cues, []);
  assert.deepEqual(sounds, []);
  const theme = LEVELS[2];
  assert.match(new Goal({ theme }).objective, /바람/);
  assert.match(theme.hint, /바람/);
  assert.doesNotMatch([theme.tape.desc, ...theme.notes].join(' '), /음악|가락/);
});

test('잔상 자막은 실제 적의 발걸음과 구별되며 인형 관찰·추격 신호가 다르다', () => {
  for (const id of ['mirror', 'lastStep']) assert.match(byId[id].label, /천|옷/);
  const { state, cues } = scanScene(1);
  Object.assign(state, {
    cancel() {}, impact() {}, ready: 0, quietUntil: 0, detections: 0,
    player: { pos: { x: 0, z: 0 }, yaw: 0 },
    entity: { cfg: { kind: 'doll' }, pos: { x: -4, z: 0 }, dist: 4 },
    settings: { captions: 1 }, el: {},
  });
  state.game.level.wrapDelta = (x, z) => ({ x, z });
  state.signal('ratchet');
  assert.deepEqual(cues, [['ratchet', -4, 0]]);
  assert.match(state.el.textContent, /왼쪽.*치맛자락/);
  state.time += 1;
  state.signal('chase');
  assert.match(state.el.textContent, /왼쪽.*숨이 끊긴다/);
});
