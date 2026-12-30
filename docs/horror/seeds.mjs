import { MaterialLibrary } from '../../src/render/materials.js';
import { Texture } from 'three';
import { Level } from '../../src/world/level.js';
import { LEVELS } from '../../src/data/levels/index.js';
import { placeTape } from '../../src/horror/recording.js';

// 실제 충돌 박스까지 포함한 25cm 간격의 보수적인 탐색. 각 경로 사이의 중점도 확인한다.
function check(lv) {
  const { S, W, H, theme, exit } = lv;
  const spawn = lv.center(...lv.spawnCell);
  const enemy = lv.center(...lv.entityCell);
  const errors = [];
  placeTape(lv, lv.tex);
  if (!lv.items.some((i) => i.type === 'tape')) errors.push('missing tape');
  const goals = lv.items.filter((it) => it.type === theme.goal?.item);
  if (goals.length !== (theme.goal?.count ?? 0)) errors.push('goal count');
  if (lv.items.filter((i) => i.type === 'battery').length < theme.pickups.battery) errors.push('battery count');
  if (lv.hitsCollider(spawn.x, spawn.z, 0.32)) errors.push('blocked spawn');
  if (!lv.wrap && (lv.hitsCollider(enemy.x, enemy.z, 0.28) || Math.hypot(spawn.x - enemy.x, spawn.z - enemy.z) < 10))
    errors.push('enemy spawn');
  const { dist } = lv.bfs(...lv.spawnCell);
  if (dist.includes(-1)) errors.push('isolated cell');
  const w = W * S * 4,
    h = H * S * 4;
  const seen = new Uint8Array(w * h),
    q = new Int32Array(w * h);
  q[0] = spawn.z * 4 * w + spawn.x * 4;
  seen[q[0]] = 1;
  let n = 1;
  for (let j = 0; j < n; j++) {
    const x = q[j] % w,
      z = (q[j] / w) | 0;
    for (const d of [0, 1, 2, 3]) {
      const dx = +(d === 0) - +(d === 1),
        dz = +(d === 2) - +(d === 3);
      const nx = (x + dx + w) % w,
        nz = (z + dz + h) % h;
      const i = nz * w + nx;
      if (seen[i] || (!lv.wrap && (nx === 0 || nz === 0))) continue;
      if (lv.hitsCollider(nx / 4, nz / 4, 0.32)) {
        seen[i] = 2;
        continue;
      }
      if (lv.hitsCollider(((x + dx / 2 + w) % w) / 4, ((z + dz / 2 + h) % h) / 4, 0.32)) continue;
      seen[i] = 1;
      q[n++] = i;
    }
  }
  for (const o of [exit, ...goals, ...lv.items.filter((i) => i.type === 'battery' || i.type === 'tape')]) {
    let ok = false;
    const r = o === exit ? (lv.wrap ? 0.84 : 1.68) : 2.35;
    for (let z = Math.floor(4 * (o.z - r)); z <= 4 * (o.z + r) && !ok; z++) {
      for (let x = Math.floor(4 * (o.x - r)); x <= 4 * (o.x + r); x++) {
        if (seen[((z + h) % h) * w + ((x + w) % w)] !== 1 || Math.hypot(x / 4 - o.x, z / 4 - o.z) > r) continue;
        if (lv.lineOfSight(x / 4, z / 4, o.x, o.z)) {
          ok = true;
          break;
        }
      }
    }
    if (!ok) errors.push('blocked ' + (o.type || 'exit'));
  }
  return errors;
}
const tex = new Proxy({}, { get: (t, k) => (t[k] ??= new Texture()) });
const count = Number(process.argv[2] || 100);
let bad = 0;
for (const t of LEVELS) {
  const start = Date.now(),
    ranges = [];
  for (let seed = 1; seed <= count; seed++) {
    let lv;
    try {
      lv = new Level(t, seed, new MaterialLibrary({get: k => tex[k]}));
      const errors = check(lv);
      if (errors.length) throw Error(errors.join(', '));
      ranges.push(lv.maxDist);
    } catch (e) {
      bad++;
      console.error(t.id, seed, e.message);
    } finally {
      lv?.dispose();
    }
  }
  console.log(
    t.id,
    ranges.length + '/' + count,
    'maxDist',
    Math.min(...ranges),
    Math.max(...ranges),
    Date.now() - start + 'ms',
  );
}
if (bad) process.exitCode = 1;
