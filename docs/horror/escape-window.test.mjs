// node --test docs/horror/escape-window.test.mjs
// 생성 맵과 별개인 통제 장면. T1은 게임이 전조 이벤트를 낸 틱의 끝이다.
// T2는 다음 물리 틱부터 입력을 한 틱씩 미뤘을 때 마지막으로 회피한 시점이다.
// 판정·이동·추격은 게임 모듈 그대로 사용한다. 렌더·오디오 지연은 포함하지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Texture } from 'three';
import { LEVELS } from '../../src/data/levels/index.js';
import { Player } from '../../src/player/player.js';
import { Grid, OPEN, DOOR } from '../../src/world/grid.js';
import { ColliderGrid } from '../../src/world/colliders.js';
import { Fixtures, STEADY } from '../../src/world/fixtures.js';
import { Level } from '../../src/world/level.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { Hound } from '../../src/entities/hound.js';
import { Backflow } from '../../src/entities/backflow.js';
import { Molt } from '../../src/entities/smiler.js';

const textures = new Map();
const materials = new MaterialLibrary({ get(k) {
  if (!textures.has(k)) textures.set(k, new Texture());
  return textures.get(k);
} });

function corridor(id) {
  const theme = LEVELS[id];
  const grid = new Grid({ ...theme, W: 8, H: 8 });
  grid.edges.fill(OPEN, 0, -1);
  const colliders = new ColliderGrid(grid);
  const fixtures = new Fixtures(grid);
  fixtures.state[grid.index(4, 2)] = STEADY;
  // x=16 문틀을 통과해 x=18의 불 켜진 칸에 진입한다.
  grid.setEdge(grid.index(3, 2), 0, DOOR);
  colliders.add(15.93, 8, 16.07, 10 - theme.doorW / 2);
  colliders.add(15.93, 10 + theme.doorW / 2, 16.07, 12);
  const water = new Uint8Array(grid.size);
  if (id === 2) water[grid.index(2, 2)] = 1;
  return Object.assign(Object.create(Level.prototype), {
    grid, fixtures, colliders, W: grid.W, H: grid.H, S: grid.S, theme, items: [], goalTotal: 3,
    layout: { water, spawn: grid.index(1, 6), exitFace: grid.index(5, 2) * 4, entityCell: grid.index(2, 2) },
  });
}

function scene(id, hz) {
  const level = corridor(id);
  const player = new Player(new PerspectiveCamera(70, 16 / 9, .05, 60));
  const Actor = { 0: Hound, 2: Backflow, 3: Molt }[id];
  const actor = new Actor(materials);
  const dt = 1 / hz;
  return function trial(delay, alternate = false) {
    actor.reset(level);
    actor.active = actor.mesh.visible = true;
    const world = { camera: player.camera, player, level, have: id === 2 ? 0 : 2, time: 0 };
    if (id === 0) {
      // 두 번째 퓨즈 이후 V의 소리. 이후 실제 발자국만 청각에 전달한다.
      player.reset(14.4, 10, Math.PI / 2);
      actor.hearing.update(dt, level, 2);
      assert.ok(actor.hear(player.pos.x, player.pos.z, 11, level));
    } else if (id === 2) {
      // 최종 수조의 마른 쪽 가장자리. 진행 단계는 출구까지의 거리가 정한다.
      player.reset(12.65, 10, -Math.PI / 2);
      actor.pos.set(11.99, 0, 10);
      actor.progress = .8;
      actor.disturbed = true;
      actor.wakeT = 3;
      actor.speed = 2.62;
    } else {
      // 두 번째 차단기를 올린 순간 뒤 2.5m. 실제 탈피와 입력 잠금을 모두 거친다.
      player.reset(12.5, 10, -Math.PI / 2);
    }

    const warning = { 0: 'brace', 2: 'climb', 3: 'peel' }[id];
    let t1, free, lost;
    const palms = [];
    for (let frame = 0; frame < 10 * hz; frame++) {
      // 화면에 전조가 나온 다음부터 조작 가능한 첫 시점을 기준으로 지연한다.
      if (t1 !== undefined && !player.focused) free ??= frame;
      if (free !== undefined && frame >= free + delay) {
        if (id === 0) {
          player.keys.add('KeyC');
          const side = alternate ? 'KeyA' : 'KeyD';
          if (Math.abs(player.pos.z - 10) < .8) player.keys.add(side);
          else player.keys.delete(side);
        } else if (id === 3 && alternate) {
          player.keys.add('KeyS');
        } else {
          // 03은 초당 360도 회전 후 질주, 02는 직진 질주 또는 걷기.
          const yaw = player.yaw + Math.PI / 2;
          const delta = Math.atan2(Math.sin(yaw), Math.cos(yaw));
          const turn = Math.min(Math.abs(delta), 2 * Math.PI * dt);
          player.look(Math.sign(delta) * turn / .0022, 0, .0022);
          if (turn === Math.abs(delta)) {
            player.keys.add('KeyW');
            if (!alternate) player.keys.add('ShiftLeft');
          }
        }
      }
      world.time = (frame + 1) * dt;
      const loud = player.update(dt, world.time, level);
      if (loud) actor.hear(player.pos.x, player.pos.z, loud * 17, level, 'step');
      const events = actor.update(dt, world);
      if (events.includes(warning)) t1 ??= frame + 1;
      if (events.includes('palm') && actor.climbT > 0) palms.push(frame + 1);
      if (events.includes('lost')) lost ??= frame + 1;
      const caught = events.includes('caught');
      const escaped = id === 0
        ? lost !== undefined && frame + 1 >= lost + hz && !actor.chasing && Math.abs(player.pos.z - 10) >= .8
        : player.pos.x >= 18;
      if (caught || escaped) {
        assert.ok(t1 > 0 && free >= t1, '전조와 조작 기회가 있어야 한다');
        return { survived: !caught, t1, free, end: frame + 1, palms };
      }
    }
    assert.fail('회피 또는 포획으로 끝나지 않은 장면');
  };
}

for (const id of [0, 2, 3]) {
  test(LEVELS[id].name + ' — 전조 후 한 틱씩 입력을 늦춰 마지막 회피를 측정', t => {
    for (const hz of [20, 60]) {
      const trial = scene(id, hz);
      const idle = trial(Infinity);
      assert.equal(idle.survived, false);
      assert.ok(trial(0, true).survived, '대안 경로도 즉시 입력 시 생존');
      if (id === 2) assert.equal(idle.palms.length, 2);
      if (id === 3) assert.ok(idle.free > idle.t1);
      const results = [];
      for (let wait = 0; wait <= idle.end - idle.free; wait++) {
        const r = trial(wait);
        assert.equal(r.t1, idle.t1);
        assert.equal(r.free, idle.free);
        results.push(r);
      }
      const last = results.findLastIndex(r => r.survived);
      assert.ok(last > 0 && results[0].survived);
      assert.ok(last + 1 < results.length);
      assert.equal(results[last + 1].survived, false);
      const { t1, free, end, palms } = idle;
      const t2 = free + last;
      // 발자국이 다시 들리는 시점에 따라 성공 구간이 둘 이상일 수도 있다.
      const intervals = [];
      for (let i = 0; i <= last; i++) {
        if (!results[i].survived) continue;
        if (!results[i - 1]?.survived) intervals.push([free + i, free + i]);
        else intervals.at(-1)[1] = free + i;
      }
      if (id === 2) assert.ok(t2 > palms[1]);
      assert.ok(intervals[0][1] > free, '즉시 입력 외에도 연속된 회피 기회가 있어야 한다');
      t.diagnostic(JSON.stringify({ hz, t1, palms, free, intervals, t2, late: t2 + 1,
        lateCaught: results[last + 1].end, idleCaught: end,
        windowSeconds: (t2 - t1) / hz, inputSeconds: (t2 - free) / hz }));
    }
  });
}
