import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Texture } from 'three';
import { finish } from '../../src/core/steps.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { prepareCreature } from '../../src/horror/creatures/sculpt.js';
import { MaterialLibrary } from '../../src/render/materials.js';
import { Level } from '../../src/world/level.js';

test('공격용 텍스처는 해당 엔티티 것만 읽고 프레임 사이에는 렌더 대상을 복원한다', () => {
  for (const kind of ['hound', 'doll', 'molt', 'backflow']) {
    const reads = [], uploads = [];
    const tex = new Proxy({}, { get(_, key) { reads.push(key); return key; } });
    let target = 'menu';
    const renderer = {
      getRenderTarget: () => target,
      setRenderTarget: (value) => { target = value; },
      compile() { assert.equal(target, 'vhs'); return [{ map: { image: true } }]; },
      initTexture: (texture) => uploads.push(texture),
    };
    const entity = { tex, mesh: {}, cfg: { kind } };
    const prepare = () => prepareCreature(renderer, {}, {}, 'vhs', entity, tex);
    const steps = prepare();
    assert.equal(steps.next().done, false);
    assert.equal(target, 'menu');
    assert.deepEqual(reads, []);
    finish(steps);
    finish(prepare());
    const expected = ['hound', 'doll'].includes(kind) ? [kind + 'Scream'] : [];
    assert.deepEqual(reads, expected);
    assert.deepEqual(uploads.slice(1), expected);
    assert.equal(uploads.length, expected.length + 1);
  }
});

test('삽입 중 준비한 레벨과 즉시 시작한 레벨의 구조, 충돌, 아이템이 일치한다', () => {
  const maps = {};
  const materials = new MaterialLibrary({ get: key => maps[key] ??= new Texture() });
  const snapshot = lv => ({
    spawn: lv.layout.spawn, entity: lv.layout.entityCell, exit: [lv.exit.x, lv.exit.z],
    walls: Array.from({ length: lv.W * lv.H }, (_, i) =>
      [0, 1, 2, 3].map(dir => lv.grid.edge(i, dir))),
    colliders: Array.from(new Set(lv.colliders.buckets.flat())),
    items: lv.items.map(({ x, z }) => [x, z]),
  });
  for (const theme of LEVELS) {
    const direct = new Level(theme, 1996, materials);
    const steps = Level.prepare(theme, 1996, materials);
    for (let i = 0; i < 3; i++) assert.equal(steps.next().done, false);
    const staged = finish(steps);
    assert.deepEqual(snapshot(staged), snapshot(direct));
    staged.dispose();
    direct.dispose();
  }
});
