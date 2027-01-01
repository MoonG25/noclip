import test from 'node:test';
import assert from 'node:assert/strict';
import { Ambience } from '../../src/audio/ambience.js';
import { Zone } from '../../src/audio/zones/zone.js';
import { Director } from '../../src/horror/director/index.js';

test('추격과 회복 중 만료된 먼 발소리, 종과 배관 사건을 밀어두지 않는다', () => {
  const played = [];
  const a = new Ambience({}, () => played.push('hud'));
  a.enter({ audio: { bell: true } });
  a._bell = () => played.push('bell');
  a._distant = () => played.push('noise');
  const timer = { first: 1, gap: [10, 11] };
  const z = new Zone({}, { drips: timer, events: timer });
  z._drip = () => played.push('drip');
  z._event = () => played.push('pipe');
  z.enter({});
  a.bellT = a.distantT = 1;
  a.update(1, true);
  z.update(1, {}, true);
  a.update(.1, false);
  z.update(.1, {}, false);
  assert.deepEqual(played, ['drip']);
  a.bellT = z.eventT = .05;
  a.update(.1, false);
  z.update(.1, {}, false);
  assert.deepEqual(played, ['drip', 'bell', 'hud', 'pipe']);
});

test('상륙 자막은 손이 닿는 두 순간과 일치하며 일반 발소리에 덮이지 않는다', () => {
  const d = Object.assign(Object.create(Director.prototype), {
    entity: { cfg: { kind: 'backflow' }, dist: 2, pos: { x: 0, z: -2 } },
    time: 0, quietUntil: 0, ready: 0, settings: { captions: 1 }, el: {},
    player: { yaw: 0, pos: { x: 0, z: 0 } },
    game: { level: { wrapDelta: (x, z) => ({ x, z }) } },
  });
  d.signal('climb');
  d.time = .26;
  d.entity.climbT = .86;
  d.signal('palm');
  assert.match(d.el.textContent, /타일/);
  d.time = .45;
  d.entity.climbT = .67;
  d.signal('palm');
  d.signal('wakeTrail');
  assert.match(d.el.textContent, /앞.*두 번째/);
  d.time = 1.62;
  d.entity.climbT = 0;
  d.signal('palm');
  assert.match(d.el.textContent, /젖은 손바닥/);
});
