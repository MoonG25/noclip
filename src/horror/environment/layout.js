// 미로의 표면 장식과 별도로, 실제로 통과할 수 있는 동선을 먼저 정한다.
import { RNG } from '../../core/rng.js';
import { WALL } from '../../world/grid.js';

export function shapeRoutes(layout, theme, seed) {
  const { grid, rooms } = layout;
  const { W, H, S } = grid;
  const lv = {
    seed,
    spawnCell: [grid.col(layout.spawn), grid.row(layout.spawn)],
    getEdge: (x,y,d) => grid.edge(grid.index(x,y), d),
    setEdge: (x,y,d,state) => grid.setEdge(grid.index(x,y), d, state),
    nb(x,y,d) {
      const n = grid.neighbor(grid.index(x,y), d);
      return n < 0 ? null : [grid.col(n), grid.row(n)];
    },
  };
  const rng = new RNG(lv.seed ^ 314);
  const exits = (x, y) => [0, 1, 2, 3].filter((d) => lv.getEdge(x, y, d) !== 1);
  // 4칸을 넘는 외길의 시작 부분에 되돌아오는 문을 낸다.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (exits(x, y).length !== 1) continue;
      let cell = [x, y],
        from = -1;
      const branch = [];
      while (branch.length < 5) {
        const onward = exits(...cell).filter((d) => d !== from);
        if (onward.length !== 1) break;
        branch.push(cell);
        cell = lv.nb(...cell, onward[0]);
        from = onward[0] ^ 1;
      }
      if (branch.length < 5) continue;
      const candidates = [];
      for (const [cx, cy] of branch) {
        for (let d = 0; d < 4; d++) {
          const n = lv.nb(cx, cy, d);
          if (!n || lv.getEdge(cx, cy, d) !== 1) continue;
          if (branch.some(([a, b]) => a === n[0] && b === n[1])) continue;
          candidates.push([cx, cy, d]);
        }
        if (candidates.length) break;
      }
      if (candidates.length) lv.setEdge(...rng.pick(candidates), 2);
    }
  // 큰 홀의 기둥은 일정한 박자로 반복하되 중앙 한 칸이 어긋난다.
  if (theme.id !== 'lobby' && !theme.water) return;
  const [sx, sy] = lv.spawnCell;
  const ranked = [...rooms].sort((a, b) => b.w * b.h - a.w * a.h);
  const hall =
    ranked.find((r) => !theme.water || sx < r.x0 - 1 || sy < r.y0 - 1 || sx > r.x0 + r.w || sy > r.y0 + r.h) ||
    ranked[0];
  if (!hall) return;
  layout.hall = hall;
  const { x0, y0, w, h } = hall;
  for (let x = 1; x < w; x++)
    for (let y = 1; y < h; y++) {
      const px = (x0 + x) * S,
        pz = (y0 + y) * S;
      if (theme.id === 'lobby' && x === w / 2 && y === h / 2) continue;
      if (!layout.pillars.some(([a, b]) => a === px && b === pz)) layout.pillars.push([px, pz]);
    }
  if (theme.id === 'lobby') {
    // 타이틀 카메라는 방 정중앙을 사용한다.
    layout.pillars = layout.pillars.filter(([x, z]) => x !== (x0 + w / 2) * S || z !== (y0 + h / 2) * S);
  }
}

// 멀리 떨어진 막다른 방 대신 여러 목표 사이를 순찰할 수 있는 갈림길에서 시작한다.
// 맵을 만들 때 한 번만 고른다. 플레이 도중의 위치나 수집 순서는 사용하지 않는다.
function patrolOrigin(lv, safe) {
  const { grid, layout, theme } = lv;
  if (!['hound', 'doll'].includes(theme.entity.kind)) return;
  const goals = lv.items.filter(o => o.type === theme.goal.item).map(o => grid.cellAt(o.x, o.z));
  if (!goals.length) return;
  const fields = [...goals, layout.exitFace >> 2].map(cell => grid.distances(cell));
  const nearest = Math.min(...fields.map(d => d[layout.entityCell]));
  const classroom = theme.entity.kind === 'doll';
  if (!classroom && nearest >= 3 && nearest <= 8) return;
  let best = Infinity;
  for (let i = 0; i < grid.size; i++) {
    if (lv.spawnDist[i] < lv.maxDist * .55) continue;
    const distances = fields.map(d => d[i]).sort((a, b) => a - b);
    if (distances[0] < 3 || distances[0] > 7) continue;
    let exits = 0;
    for (let d = 0; d < 4; d++) if (grid.edge(i, d) !== WALL) exits++;
    if (exits < 2) continue;
    // 교실의 외딴 시작점은 여러 교실을 잇는 쪽으로 옮긴다. 출발점의 하한은 그대로 둔다.
    const detour = classroom ? .5 * (distances[2] ?? 0) + lv.spawnDist[i] * .7 : 0;
    const score = detour + distances[1] + Math.abs(distances[0] - 4) + (exits === 2 ? 3 : 0);
    if (score < best && safe(lv.center(...lv.xy(i)))) {
      layout.entityCell = i;
      best = score;
    }
  }
}

export function freeEntitySpawn(lv) {
  if (lv.wrap) return;
  const start = lv.center(...lv.spawnCell);
  const safe = (p) => !lv.hitsCollider(p.x, p.z, 0.43) && Math.hypot(p.x - start.x, p.z - start.z) >= 12;
  patrolOrigin(lv, safe);
  const c = lv.center(...lv.entityCell);
  if (safe(c)) return;
  for (let i = 0; i < lv.spawnDist.length; i++) {
    if (lv.spawnDist[i] < lv.maxDist * 0.55) continue;
    const cell = [i % lv.W, Math.floor(i / lv.W)];
    const p = lv.center(...cell);
    if (safe(p)) {
      lv.layout.entityCell = i;
      break;
    }
  }
}
